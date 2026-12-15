import Phaser from "phaser";
import { GAME_CONFIG } from "./data/gameData";
import { BootScene } from "./scenes/BootScene";
import { MenuScene } from "./scenes/MenuScene";
import { TestRoomScene } from "./scenes/TestRoomScene";
import { HudScene } from "./scenes/HudScene";
import { PauseScene } from "./scenes/PauseScene";

const { logical_width: W, logical_height: H } = GAME_CONFIG.viewport;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#10221a",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 },
  physics: {
    default: "arcade",
    arcade: { gravity: { x: 0, y: GAME_CONFIG.player.gravity }, fixedStep: true, fps: 60, debug: new URLSearchParams(location.search).has("debug") },
  },
  scene: [BootScene, MenuScene, TestRoomScene, HudScene, PauseScene],
});
