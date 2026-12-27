import { PIECE_DEFS, PIECE_IDS } from './pieces.js';
import {
  buildPlacedPiece,
  translatePiece,
  piecesOverlap,
  findDropHeight,
  EPS,
  CONTACT_EPS,
} from './geometry.js';
import { evaluateStructureStability } from './physics.js';

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isDiagAngle(deg) {
  return deg % 90 !== 0;
}

function getPieceOrientations(id, mode = 'any') {
  const def = PIECE_DEFS[id];
  const flips = def.canFlip ? [false, true] : [false];
  const list = [];
  for (const flipped of flips) {
    for (const angleDeg of def.angles) {
      const diag = isDiagAngle(angleDeg);
      if (mode === 'ortho' && diag) continue;
      if (mode === 'diag' && !diag) continue;
      list.push({ id, angleDeg, flipped });
    }
  }
  return list;
}

/**
 * Place a piece on the floor y = 0 at horizontal x = targetX (centered at targetX).
 */
function placeOnFloor(orient, targetX) {
  const p0 = buildPlacedPiece({ ...orient, x: 0, y: 0 });
  const center = (p0.bbox.minX + p0.bbox.maxX) * 0.5;
  return translatePiece(p0, targetX - center, -p0.bbox.minY);
}

/**
 * Compute horizontal slide on y = 0 toward targetPieces (dir = +1 moves right, -1 moves left)
 * until `moving` touches a piece in `targetPieces` without overlapping.
 */
function slideOnFloorToward(moving, targetPieces, dir) {
  // Check vertical overlap first; use horizontal swept separation
  let bestShift = dir > 0 ? Infinity : -Infinity;
  let hit = false;

  for (const tp of targetPieces) {
    if (
      moving.bbox.maxY - tp.bbox.minY <= EPS ||
      tp.bbox.maxY - moving.bbox.minY <= EPS
    ) {
      continue;
    }
    for (const sqM of moving.squares) {
      for (const sqT of tp.squares) {
        if (
          sqM.bbox.maxY - sqT.bbox.minY <= EPS ||
          sqT.bbox.maxY - sqM.bbox.minY <= EPS
        ) {
          continue;
        }
        const dx = computeHorizontalStopOffset(sqM.corners, sqT.corners, dir);
        if (dx !== null) {
          if (dir > 0 && dx >= -CONTACT_EPS && dx < bestShift) {
            bestShift = dx;
            hit = true;
          } else if (dir < 0 && dx <= CONTACT_EPS && dx > bestShift) {
            bestShift = dx;
            hit = true;
          }
        }
      }
    }
  }

  if (!hit || Math.abs(bestShift) > 12) return null;
  const moved = translatePiece(moving, bestShift, 0);
  for (const tp of targetPieces) {
    if (piecesOverlap(moved, tp, 2e-3)) return null;
  }
  return moved;
}

function polygonXRangeAtY(corners, y) {
  let minX = Infinity;
  let maxX = -Infinity;
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = corners[i];
    const [x2, y2] = corners[(i + 1) % n];
    if (Math.abs(y1 - y2) < 1e-9) {
      if (Math.abs(y - y1) < 1e-5) {
        minX = Math.min(minX, x1, x2);
        maxX = Math.max(maxX, x1, x2);
      }
      continue;
    }
    const t = (y - y1) / (y2 - y1);
    if (t >= -1e-6 && t <= 1 + 1e-6) {
      const x = x1 + t * (x2 - x1);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  return minX <= maxX ? [minX, maxX] : null;
}

function computeHorizontalStopOffset(cornersM, cornersT, dir) {
  const ys = [];
  let minYM = Infinity,
    maxYM = -Infinity,
    minYT = Infinity,
    maxYT = -Infinity;
  for (const [, y] of cornersM) {
    if (y < minYM) minYM = y;
    if (y > maxYM) maxYM = y;
  }
  for (const [, y] of cornersT) {
    if (y < minYT) minYT = y;
    if (y > maxYT) maxYT = y;
  }
  const lo = Math.max(minYM, minYT);
  const hi = Math.min(maxYM, maxYT);
  if (hi - lo <= EPS) return null;

  ys.push(lo + 1e-6, hi - 1e-6);
  for (const [, y] of cornersM) {
    if (y > lo + 1e-6 && y < hi - 1e-6) ys.push(y);
  }
  for (const [, y] of cornersT) {
    if (y > lo + 1e-6 && y < hi - 1e-6) ys.push(y);
  }

  let stopDx = dir > 0 ? Infinity : -Infinity;
  for (const y of ys) {
    const xrM = polygonXRangeAtY(cornersM, y);
    const xrT = polygonXRangeAtY(cornersT, y);
    if (!xrM || !xrT) continue;
    if (dir > 0) {
      // moving right from left of T
      const dx = xrT[0] - xrM[1];
      if (dx < stopDx) stopDx = dx;
    } else {
      // moving left from right of T
      const dx = xrT[1] - xrM[0];
      if (dx > stopDx) stopDx = dx;
    }
  }
  if (!Number.isFinite(stopDx)) return null;
  return stopDx;
}

/**
 * Strictly align candidate X-anchors to exact lattice vertices ONLY
 * (never CoM or midpoints — fixes the subtle grid-misalignment gap bug!).
 */
function getAssemblyXAnchors(placed, newOrient, orientMode) {
  const anchors = [];
  const newProto = buildPlacedPiece({ ...newOrient, x: 0, y: 0 });
  const latticeStep = orientMode === 'diag' ? Math.SQRT1_2 : 1.0;

  // Reference: ONLY outline vertices of newProto
  const refXs = new Set();
  for (const v of newProto.outline) {
    refXs.add(Math.round(v[0] * 10000) / 10000);
  }

  // Targets: ONLY outline vertices of placed pieces
  const targetXs = new Set();
  let sMinX = Infinity,
    sMaxX = -Infinity;
  for (const p of placed) {
    if (p.bbox.minX < sMinX) sMinX = p.bbox.minX;
    if (p.bbox.maxX > sMaxX) sMaxX = p.bbox.maxX;
    for (const v of p.outline) {
      targetXs.add(v[0]);
    }
  }

  const originX = placed[0].bbox.minX;
  const refArr = Array.from(refXs);
  const tgtArr = Array.from(targetXs);

  // Deduplicate candidate world X translations strictly on latticeStep multiples from originX
  const seenStep = new Set();
  for (const txTarget of tgtArr) {
    for (const rxRef of refArr) {
      const rawTx = txTarget - rxRef;
      const candMinX = rawTx + newProto.bbox.minX;
      const stepsFromOrigin = Math.round((candMinX - originX) / latticeStep);
      const snappedMinX = originX + stepsFromOrigin * latticeStep;
      // Reject if raw alignment was not already on-lattice
      if (Math.abs(candMinX - snappedMinX) > 1e-2) continue;

      const tx = snappedMinX - newProto.bbox.minX;
      if (seenStep.has(stepsFromOrigin)) continue;
      seenStep.add(stepsFromOrigin);

      // Keep within reasonable horizontal envelope around placed
      if (tx + newProto.bbox.maxX < sMinX - 0.5) continue;
      if (tx + newProto.bbox.minX > sMaxX + 0.5) continue;
      anchors.push({ tx, newProto });
    }
  }

  return shuffle(anchors);
}

/**
 * Generate candidate next placements of `pieceId` onto `placed` (either dropping from above
 * or placing on floor & sliding), strictly aligned to the puzzle's lattice.
 */
function generateNextPlacements(placed, pieceId, orientMode, maxCandidates = 36) {
  const orientations = shuffle(getPieceOrientations(pieceId, orientMode));
  const results = [];
  const topY = placed.reduce((m, p) => Math.max(m, p.bbox.maxY), 0);
  const latticeStep = orientMode === 'diag' ? Math.SQRT1_2 : 1.0;

  for (const orient of orientations) {
    const anchors = getAssemblyXAnchors(placed, orient, orientMode);
    const sampleLimit = Math.min(anchors.length, 20);

    for (let i = 0; i < sampleLimit; i++) {
      const { tx, newProto } = anchors[i];
      // Drop from above structure
      const lifted = translatePiece(newProto, tx, topY + 2 - newProto.bbox.minY);
      const rawLanded = findDropHeight(lifted, placed);
      if (rawLanded) {
        // Snap minY cleanly onto lattice multiple from y = 0
        const ySteps = Math.round(rawLanded.bbox.minY / latticeStep);
        const targetMinY = ySteps * latticeStep;
        if (Math.abs(rawLanded.bbox.minY - targetMinY) < 0.015) {
          const snapped = translatePiece(rawLanded, 0, targetMinY - rawLanded.bbox.minY);
          const overlaps = placed.some((sp) => piecesOverlap(snapped, sp, 2e-3));
          if (!overlaps) {
            results.push(snapped);
          }
        } else {
          results.push(rawLanded);
        }
      }

      if (results.length >= maxCandidates) break;
    }

    // Also try floor-sliding to lean/buttress existing pieces, keeping exact lattice alignment
    if (results.length < maxCandidates) {
      const originX = placed[0].bbox.minX;
      const floorStartLeft = placeOnFloor(orient, placed[0].bbox.minX - 5);
      const slidRight = slideOnFloorToward(floorStartLeft, placed, 1);
      if (slidRight) {
        const steps = Math.round((slidRight.bbox.minX - originX) / latticeStep);
        if (Math.abs(slidRight.bbox.minX - (originX + steps * latticeStep)) < 0.015) {
          results.push(
            translatePiece(
              slidRight,
              originX + steps * latticeStep - slidRight.bbox.minX,
              -slidRight.bbox.minY
            )
          );
        }
      }

      const floorStartRight = placeOnFloor(orient, placed[placed.length - 1].bbox.maxX + 5);
      const slidLeft = slideOnFloorToward(floorStartRight, placed, -1);
      if (slidLeft) {
        const steps = Math.round((slidLeft.bbox.minX - originX) / latticeStep);
        if (Math.abs(slidLeft.bbox.minX - (originX + steps * latticeStep)) < 0.015) {
          results.push(
            translatePiece(
              slidLeft,
              originX + steps * latticeStep - slidLeft.bbox.minX,
              -slidLeft.bbox.minY
            )
          );
        }
      }
    }

    if (results.length >= maxCandidates) break;
  }

  return results;
}

function getStabilityOptions(difficulty, extra = {}) {
  const comMargin = difficulty === 1 ? 0.05 : difficulty === 2 ? 0.035 : 0.025;
  const pieceMargin = difficulty === 1 ? 0.04 : difficulty === 2 ? 0.0 : -0.02;
  return {
    muFloor: 0.3,
    muBlock: 0.25,
    comMargin,
    pieceMargin,
    baseMargin: 0.12,
    ...extra,
  };
}

/**
 * Try creating a twin-pillar base on the floor on the exact ortho or 45-deg lattice for bridges/arches!
 */
function tryCreateBridgeBase(piecesOrder, orientMode, difficulty) {
  const idA = piecesOrder[0];
  const idB = piecesOrder[1];
  const orientsA = shuffle(getPieceOrientations(idA, orientMode));
  const orientsB = shuffle(getPieceOrientations(idB, orientMode));
  const gaps =
    orientMode === 'diag'
      ? [0, Math.SQRT1_2, Math.SQRT2]
      : [0, 1.0, 2.0];
  const stabOpts = getStabilityOptions(difficulty);

  for (const oA of orientsA.slice(0, 6)) {
    const pA = placeOnFloor(oA, 0);
    if (!evaluateStructureStability([pA], stabOpts).stable) continue;

    for (const oB of orientsB.slice(0, 6)) {
      for (const gap of gaps) {
        const pB0 = buildPlacedPiece({ ...oB, x: 0, y: 0 });
        const pB = translatePiece(
          pB0,
          pA.bbox.maxX + gap - pB0.bbox.minX,
          -pB0.bbox.minY
        );
        if (evaluateStructureStability([pA, pB], stabOpts).stable) {
          return [pA, pB];
        }
      }
    }
  }
  return null;
}

/**
 * Score how "human-designed" and interesting a valid connected puzzle is.
 */
function scoreDesignQuality(pieces, contacts, difficulty) {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  let totalMass = 0;
  let elevatedPieces = 0;
  let bridgePieces = 0;

  const pieceContactCounts = new Int32Array(pieces.length);
  const touchedPartners = Array.from({ length: pieces.length }, () => new Set());
  const pairContactCounts = new Map();
  for (const pc of contacts.pairContacts) {
    pieceContactCounts[pc.aIdx]++;
    pieceContactCounts[pc.bIdx]++;
    touchedPartners[pc.aIdx].add(pc.bIdx);
    touchedPartners[pc.bIdx].add(pc.aIdx);
    const key = `${pc.aIdx}-${pc.bIdx}`;
    pairContactCounts.set(key, (pairContactCounts.get(key) || 0) + 1);
  }

  let cradlePairs = 0;
  for (const cnt of pairContactCounts.values()) {
    if (cnt >= 2) cradlePairs++;
  }

  const floorPieceSet = new Set(contacts.floorContacts.map((fc) => fc.pieceIdx));
  const diagCount = pieces.filter((p) => isDiagAngle(p.angleDeg)).length;

  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p.bbox.minX < minX) minX = p.bbox.minX;
    if (p.bbox.maxX > maxX) maxX = p.bbox.maxX;
    if (p.bbox.minY < minY) minY = p.bbox.minY;
    if (p.bbox.maxY > maxY) maxY = p.bbox.maxY;
    totalMass += p.mass;

    if (!floorPieceSet.has(i)) {
      elevatedPieces++;
      if (touchedPartners[i].size >= 2) {
        bridgePieces++;
      }
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const bboxArea = Math.max(1, width * height);
  const density = totalMass / bboxArea;

  let score = 0;

  // 1. Reward flush interlocking perimeter + cradles + bridges
  score += contacts.totalSharedEdgeLen * 2.8;
  score += cradlePairs * 4.0;
  score += bridgePieces * 8.5;
  score += elevatedPieces * 3.8;

  // 2. Reward compact OR dramatically tall balanced silhouettes (like real Yellow W cards!)
  if (height >= 2.4 && height <= 7.8) score += 7;
  if (height > 7.8) score -= (height - 7.8) * 3.0;
  if (width >= 2.5 && width <= 6.8) score += 6;
  if (width < 2.2) score -= (2.2 - width) * 5;
  if (width > 7.5) score -= (width - 7.5) * 4.5;
  if (height < 2.1) score -= (2.1 - height) * 8;

  // Ideal density ~0.28 - 0.72 (interesting tall towers, arches & pockets!)
  if (density >= 0.28 && density <= 0.72) {
    score += 7;
  } else {
    score -= Math.abs(density - 0.5) * 10;
  }

  // 3. Encourage interesting verticality including 1-wide-base sculptures (like Yellow W!)
  if (floorPieceSet.size === 1 && height <= 8.0) {
    score += 4.5;
  }
  if (pieces.length >= 4 && floorPieceSet.size === 2) {
    score += 2.5;
  }
  if (floorPieceSet.size > 2) {
    score -= (floorPieceSet.size - 2) * 6;
  }

  // 4. Difficulty-specific richness
  if (difficulty === 3 && elevatedPieces >= 3) {
    score += 4;
  }

  // 5. Horizontal visual balance (overall CoM close to bbox center)
  let totalX = 0;
  for (const p of pieces) totalX += p.com[0] * p.mass;
  const overallComX = totalX / totalMass;
  const bboxCenterX = (minX + maxX) * 0.5;
  score -= Math.abs(overallComX - bboxCenterX) * 2.5;

  // Slight organic randomness so top-tier designs vary smoothly
  score += Math.random() * 1.8;

  return {
    score,
    stats: {
      width: Number(width.toFixed(2)),
      height: Number(height.toFixed(2)),
      diagCount,
      orthoCount: pieces.length - diagCount,
      bridgePieces,
      elevatedPieces,
      floorCount: floorPieceSet.size,
    },
  };
}

function pickOrientationFamily(difficulty) {
  const r = Math.random();
  // Pure regular (ortho) OR pure diagonal (diag) - never mixed inside one puzzle!
  if (difficulty === 1) return r < 0.32 ? 'diag' : 'ortho';
  if (difficulty === 2) return r < 0.45 ? 'diag' : 'ortho';
  return r < 0.55 ? 'diag' : 'ortho';
}

/**
 * Generate a single candidate puzzle for target piece count, difficulty, and orientation family ('ortho' | 'diag').
 */
function buildSingleCandidate(difficulty, targetCount, orientMode, useBridgeBase) {
  const piecesOrder = shuffle(PIECE_IDS).slice(0, targetCount);
  const stepOpts = getStabilityOptions(difficulty);
  const finalOpts = getStabilityOptions(difficulty, {
    checkAspect: true,
    requireWideDiagBase: targetCount >= 4,
    requireSingleAssembly: true,
  });

  let placed = [];

  if (useBridgeBase && targetCount >= 4) {
    const twinBase = tryCreateBridgeBase(piecesOrder, orientMode, difficulty);
    if (twinBase) {
      placed = twinBase;
    }
  }

  if (placed.length === 0) {
    const firstId = piecesOrder[0];
    const candidates = shuffle(getPieceOrientations(firstId, orientMode));
    for (const orient of candidates) {
      const p0 = placeOnFloor(orient, 0);
      if (evaluateStructureStability([p0], stepOpts).stable) {
        placed = [p0];
        break;
      }
    }
    // In diag mode, if randomly picked first piece has no 2-point floor base (e.g. 'S'), swap a valid base piece to index 0
    if (placed.length === 0) {
      for (let swapIdx = 1; swapIdx < piecesOrder.length; swapIdx++) {
        const altId = piecesOrder[swapIdx];
        for (const orient of shuffle(getPieceOrientations(altId, orientMode))) {
          const p0 = placeOnFloor(orient, 0);
          if (evaluateStructureStability([p0], stepOpts).stable) {
            [piecesOrder[0], piecesOrder[swapIdx]] = [piecesOrder[swapIdx], piecesOrder[0]];
            placed = [p0];
            break;
          }
        }
        if (placed.length > 0) break;
      }
    }
  }

  if (placed.length === 0) return null;

  // Iteratively add remaining pieces strictly within the SAME orientation family (`orientMode`)
  for (let step = placed.length; step < targetCount; step++) {
    const nextId = piecesOrder[step];
    const candidates = generateNextPlacements(placed, nextId, orientMode, 36);
    let chosen = null;
    let bestStepScore = -Infinity;

    for (const cand of candidates) {
      const trial = [...placed, cand];
      const isLast = step === targetCount - 1;

      const evalRes = evaluateStructureStability(
        trial,
        isLast ? finalOpts : stepOpts
      );
      if (!evalRes.stable) continue;

      let stepScore = evalRes.contacts.totalSharedEdgeLen * 2.5;
      if (cand.bbox.minY > 0.25) stepScore += 3.6;
      if (cand.bbox.maxY > 7.8) stepScore -= 3.0;
      stepScore += Math.random() * 2.6;

      if (stepScore > bestStepScore) {
        bestStepScore = stepScore;
        chosen = cand;
      }
    }

    if (!chosen) return null;
    placed.push(chosen);
  }

  // Final strict verification (plus confirm every intermediate prefix is stable on its own)
  for (let k = 0; k < placed.length; k++) {
    const isLast = k === placed.length - 1;
    const prefixCheck = evaluateStructureStability(
      placed.slice(0, k + 1),
      isLast ? finalOpts : stepOpts
    );
    if (!prefixCheck.stable) return null;
  }
  const finalCheck = evaluateStructureStability(placed, finalOpts);
  if (!finalCheck.stable) return null;

  // Normalize X so structure is centered around x = 0
  let minX = Infinity,
    maxX = -Infinity;
  for (const p of placed) {
    if (p.bbox.minX < minX) minX = p.bbox.minX;
    if (p.bbox.maxX > maxX) maxX = p.bbox.maxX;
  }
  const shiftX = -(minX + maxX) * 0.5;
  const normalized = placed.map((p) => translatePiece(p, shiftX, 0));

  const { score, stats } = scoreDesignQuality(normalized, finalCheck.contacts, difficulty);

  return {
    difficulty,
    orientation: orientMode,
    pieces: normalized,
    stats,
    score,
    signature: normalized
      .map(
        (p) =>
          `${p.id}:${p.angleDeg}:${p.flipped ? 1 : 0}:${Math.round(p.x * 10)}:${Math.round(p.y * 10)}`
      )
      .sort()
      .join('|'),
  };
}

/**
 * Generate a polished human-style TEAM3 puzzle for 1★, 2★, or 3★.
 * Every puzzle is strictly pure regular (orthogonal) OR pure diagonal (45°),
 * and strictly verified for buildability and static stability at EVERY step.
 */
export function generatePuzzle(difficulty = 2, recentSignatures = new Set()) {
  const diff = [1, 2, 3].includes(difficulty)
    ? difficulty
    : randItem([1, 2, 3]);

  const targetCount =
    diff === 1
      ? Math.random() < 0.45
        ? 3
        : 4
      : diff === 2
        ? Math.random() < 0.35
          ? 4
          : 5
        : 5;

  const orientMode = pickOrientationFamily(diff);

  let bestPuzzle = null;
  const maxAttempts = 36;

  for (let i = 0; i < maxAttempts; i++) {
    // Mix single-wide-base dramatic towers (like real Yellow W cards) and twin-pillar bridges
    const useBridgeBase = targetCount >= 4 && i % 3 === 1;
    const cand = buildSingleCandidate(diff, targetCount, orientMode, useBridgeBase);
    if (!cand) continue;
    if (recentSignatures.has(cand.signature)) continue;

    if (!bestPuzzle || cand.score > bestPuzzle.score) {
      bestPuzzle = cand;
    }
    if (i >= 12 && bestPuzzle && bestPuzzle.score >= 22) break;
  }

  // Fallback keeping strict stability & orientation purity
  if (!bestPuzzle) {
    const fallbackMode = orientMode === 'diag' ? 'ortho' : 'diag';
    for (let i = 0; i < 24; i++) {
      const cand = buildSingleCandidate(diff, targetCount, fallbackMode, i % 2 === 0);
      if (cand && (!bestPuzzle || cand.score > bestPuzzle.score)) {
        bestPuzzle = cand;
      }
    }
  }

  return bestPuzzle;
}
