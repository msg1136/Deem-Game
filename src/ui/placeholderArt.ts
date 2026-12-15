import Phaser from "phaser";

/**
 * PLACEHOLDER ART. Simple generated shapes so gameplay can be built before the
 * production atlases exist (docs/05). Every texture key here starts with "ph_" so
 * they are easy to find and replace. None of this is final art.
 */
export function createPlaceholderTextures(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const tex = (key: string, w: number, h: number, draw: () => void) => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };

  // Deem: 42x86 body. Red-orange top, beige trousers, black hair with bun, brown satchel, flower.
  tex("ph_deem", 48, 90, () => {
    g.fillStyle(0xe8b48a).fillCircle(24, 22, 15); // face
    g.fillStyle(0x15110f).fillEllipse(24, 13, 34, 18).fillCircle(24, 2 + 4, 7); // hair + bun
    g.fillStyle(0xf2c4cf).fillCircle(31, 7, 4); // flower
    g.fillStyle(0x15110f).fillCircle(19, 24, 2).fillCircle(29, 24, 2); // eyes
    g.fillStyle(0xd9482b).fillRoundedRect(9, 36, 30, 28, 8); // top
    g.fillStyle(0x7a4a26).fillRoundedRect(28, 46, 14, 12, 3); // satchel
    g.fillStyle(0xe7d6b5).fillRect(12, 62, 10, 22).fillRect(26, 62, 10, 22); // trousers
    g.fillStyle(0x9a6234).fillRoundedRect(10, 82, 14, 8, 3).fillRoundedRect(25, 82, 14, 8, 3); // shoes
  });

  tex("ph_ground", 64, 64, () => {
    g.fillStyle(0x7b6a55).fillRect(0, 0, 64, 64);
    g.fillStyle(0x6b5a46).fillRect(0, 20, 30, 20).fillRect(34, 44, 30, 20);
  });
  tex("ph_grass", 64, 14, () => {
    g.fillStyle(0x6fae3c).fillRect(0, 0, 64, 12);
    g.fillStyle(0x8fcf52).fillRect(0, 0, 64, 4);
  });
  tex("ph_oneway", 64, 20, () => {
    g.fillStyle(0x8c5a2b).fillRoundedRect(0, 0, 64, 20, 6);
    g.fillStyle(0xf5e08a).fillRect(0, 0, 64, 4); // lit landing edge
  });
  tex("ph_moving", 64, 24, () => {
    g.fillStyle(0x4f8aa8).fillRoundedRect(0, 0, 64, 24, 8);
    g.fillStyle(0xf5e08a).fillRect(0, 0, 64, 4);
  });
  tex("ph_mushroom", 80, 60, () => {
    g.fillStyle(0xf0e6d2).fillRect(30, 30, 20, 30);
    g.fillStyle(0xd6322b).fillEllipse(40, 26, 80, 44);
    g.fillStyle(0xffffff).fillCircle(22, 20, 6).fillCircle(48, 12, 7).fillCircle(60, 28, 5);
  });
  tex("ph_lantern", 36, 70, () => {
    g.fillStyle(0x3b2a1a).fillRect(15, 20, 6, 50);
    g.fillStyle(0x6d5a3a).fillRoundedRect(4, 0, 28, 30, 6);
    g.fillStyle(0x555555).fillRoundedRect(9, 5, 18, 20, 4);
  });
  tex("ph_lantern_on", 36, 70, () => {
    g.fillStyle(0x3b2a1a).fillRect(15, 20, 6, 50);
    g.fillStyle(0x6d5a3a).fillRoundedRect(4, 0, 28, 30, 6);
    g.fillStyle(0xffd34d).fillRoundedRect(9, 5, 18, 20, 4);
  });
  tex("ph_strawberry", 32, 36, () => {
    g.fillStyle(0x3d9a3a).fillTriangle(8, 6, 24, 6, 16, 0);
    g.fillStyle(0xe2354a).fillTriangle(2, 8, 30, 8, 16, 36).fillCircle(16, 14, 13);
    g.fillStyle(0xffe08a).fillCircle(11, 15, 1.5).fillCircle(20, 13, 1.5).fillCircle(16, 22, 1.5);
  });
  tex("ph_shield_flower", 36, 36, () => {
    g.fillStyle(0x9fd4ff);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.fillCircle(18 + Math.cos(a) * 10, 18 + Math.sin(a) * 10, 7); }
    g.fillStyle(0xfff3a0).fillCircle(18, 18, 7);
  });
  tex("ph_acorn_soldier", 44, 52, () => {
    g.fillStyle(0x6b3f1d).fillEllipse(22, 14, 40, 22); // cap
    g.fillStyle(0xb7793d).fillEllipse(22, 32, 34, 36);
    g.fillStyle(0x1a1a1a).fillCircle(16, 30, 3).fillCircle(28, 30, 3);
  });
  tex("ph_boss", 160, 200, () => {
    g.fillStyle(0x5b4630).fillRoundedRect(20, 40, 120, 150, 30);
    g.fillStyle(0x3e6b2d).fillEllipse(80, 40, 170, 90);
    g.fillStyle(0x7d6a7d, 0.6).fillEllipse(80, 110, 140, 160); // dust veil
    g.fillStyle(0xffe08a).fillCircle(55, 100, 10).fillCircle(105, 100, 10);
    g.fillStyle(0x3a2b1c).fillRect(10, 175, 30, 25).fillRect(120, 175, 30, 25);
  });
  tex("ph_leaf", 26, 18, () => {
    g.fillStyle(0x7fb93f).fillEllipse(13, 9, 26, 14);
    g.lineStyle(2, 0x3d6b1c).lineBetween(2, 9, 24, 9);
  });
  tex("ph_root_wave", 70, 46, () => {
    g.fillStyle(0x6b4a2a).fillTriangle(0, 46, 35, 0, 70, 46);
    g.fillStyle(0x8a6238).fillTriangle(14, 46, 35, 14, 56, 46);
  });
  tex("ph_pillar", 110, 300, () => {
    g.fillStyle(0x5e4126).fillRoundedRect(10, 0, 90, 300, 20);
    g.fillStyle(0x7a5532).fillRect(30, 0, 18, 300);
  });
  tex("ph_marker", 110, 20, () => {
    g.fillStyle(0xff6a3d, 0.9).fillRoundedRect(0, 0, 110, 20, 10);
  });
  tex("ph_light", 200, 40, () => {
    g.fillStyle(0xfff2a8, 0.85).fillEllipse(100, 20, 200, 36);
    g.fillStyle(0xffffff, 0.9).fillEllipse(70, 20, 110, 16);
  });
  tex("ph_cloud", 120, 50, () => {
    g.fillStyle(0xffffff, 0.95).fillCircle(30, 30, 20).fillCircle(60, 22, 24).fillCircle(90, 30, 20);
  });
  tex("ph_pixel", 4, 4, () => {
    g.fillStyle(0xffffff).fillRect(0, 0, 4, 4);
  });
  g.destroy();
}
