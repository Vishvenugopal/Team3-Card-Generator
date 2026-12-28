# Blueprint/Puzzle Card Generator Tool for Team3
<img src="GitHubScreenshots/SiteScreenshotPuzzle.png" alt="Site Screenshot" width="500">


### Online Website Link: [https://vishvenugopal.github.io/Team3-Card-Generator/](https://vishvenugopal.github.io/Team3-Card-Generator/)

## About 
This is a simple tool for generating new cards for the board game Team3. I found that the original board game only came with a few cards, mainly for the 3v3 gamemode which I play the most, so I made this tool to easily generate them! 

All generated cards are physically balanced so that it's possible to complete. Both diagonal and straight puzzles are generated.

I'm planning to add more modes, such as the main 3 player mode, and other special modes from the board games. This current version is just for the 3v3 mode.

The board game is published by Brain Games, designed by Alex Cutler and Matt Fantastic, with art by Reinis Pētersons. This tool is unofficial. 

## Features & Controls
- **Difficulty Selection**: Toggle **1, 2, and 3 stars** individually (leave all three selected for a mix of all levels).
- **Edition Theme**: Switch between the **Pink** and **Green** box palettes.
- **Hide new / Reveal new**: Toggle whether newly generated cards start flipped to the hidden back side (**Hide new**, on by default) or face-up (**Reveal new**).
- **Keyboard Shortcuts**:
  - `Space` or `→`: Reveal the current card if hidden, or generate a new card if revealed.
  - `←` or `Ctrl+Z` (`Cmd+Z` on Mac): Hide the card first (if just revealed or hidden-by-default), or return to the previous card. Unrevealed skipped cards stay hidden.
- **Info**: Explains the tool and the original TEAM3 board game (`Esc` closes the window).

## Running it yourself
If you want to edit the code for yourself and don't want to use the online website link, here are some basic instructions:

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18 or newer, which includes `npm`)
- Git (optional, if cloning from GitHub)

### Local Setup
1. **Clone the repository** (or download and unzip the code):
   ```bash
   git clone https://github.com/Vishvenugopal/Team-3-Puzzle-Generator.git
   cd Team-3-Puzzle-Generator
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Start the local development server**:
   ```bash
   npm run dev
   ```
   Open the local URL printed in your terminal (usually `http://localhost:5173`).

### Other Scripts
- **Build for production** (outputs to `dist/`):
  ```bash
  npm run build
  ```
- **Preview the production build locally**:
  ```bash
  npm run preview
  ```

