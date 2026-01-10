import Player from '../entities/Player.js';

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        this.load.spritesheet('player', 'assets/madeline.png', { frameWidth: 156, frameHeight: 209 });
    }

    create() {
        // UI Layer
        this.timeText = this.add.text(16, 16, 'Time: 0:00', { fontSize: '24px', fill: '#fff' }).setScrollFactor(0).setDepth(10);
        this.staminaBar = this.add.graphics().setScrollFactor(0).setDepth(10);

        // Game Variables
        this.gameTime = 0; // ms
        this.maxGameTime = 15 * 60 * 1000; // 15 minutes
        this.nextSpawnX = 0;
        this.groundLevel = 550;
        this.lastPlatformY = this.groundLevel;

        // Input for restart testing (optional)
        this.keys = this.input.keyboard.addKeys('R');

        // Floors for testing
        this.platforms = this.physics.add.staticGroup();
        // Generate initial platform
        this.addPlatform(0, this.groundLevel, 2400); // Start platform
        this.nextSpawnX = 2400;

        // Player
        this.player = new Player(this, 100, 450);

        // Collisions
        this.physics.add.collider(this.player, this.platforms);

        // Camera
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.cameras.main.setDeadzone(100, 100);
        this.cameras.main.setBounds(0, 0, Number.MAX_SAFE_INTEGER, 600); // Prevent camera from scrolling left of 0

        // Procedural Generation loop check
        this.time.addEvent({ delay: 500, callback: this.checkGeneration, callbackScope: this, loop: true });
    }

    update(time, delta) {
        if (!this.player) return;

        this.player.update(time, delta);

        // Update Time
        this.gameTime += delta;
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        this.timeText.setText(`Time: ${minutes}:${seconds.toString().padStart(2, '0')}`);

        // Draw Stamina Bar
        this.staminaBar.clear();
        this.staminaBar.fillStyle(0x333333, 0.8);
        this.staminaBar.fillRect(16, 50, 104, 12);

        const staminaPercent = Phaser.Math.Clamp(this.player.currentStamina / this.player.maxStamina, 0, 1);
        const color = staminaPercent > 0.3 ? 0x00ff00 : 0xff0000;
        this.staminaBar.fillStyle(color, 1);
        this.staminaBar.fillRect(18, 52, 100 * staminaPercent, 8);

        // Check End Condition
        if (this.gameTime >= this.maxGameTime) {
            this.scene.start('EndScene');
        }

        // Fall reset (simple death)
        if (this.player.y > 800) {
            this.scene.restart();
            // Reset generative partials
            this.nextSpawnX = 800;
            this.lastPlatformY = this.groundLevel;
        }
    }

    checkGeneration() {
        // Spawn ahead
        const viewRight = this.cameras.main.worldView.right;
        const spawnDistance = 1000; // spawn up to this far ahead

        while (this.nextSpawnX < viewRight + spawnDistance) {
            this.spawnPlatformSegment();
        }

        // Cleanup behind
        const viewLeft = this.cameras.main.worldView.left;
        this.platforms.children.each(platform => {
            // Check if the RIGHT edge of the platform is well behind the view
            const platformRight = platform.x + (platform.displayWidth / 2);
            if (platform && platformRight < viewLeft - 100) {
                this.platforms.remove(platform, true, true);
            }
        });
    }

    spawnPlatformSegment() {
        // Player stats: Speed 250, Jump 550, Gravity 1000
        // Max Jump Height ~ 150px
        // Max Jump Distance (flat) ~ 275px

        const minGap = 80;
        // We calculate max gap conservatively
        const baseMaxGap = 200;

        const width = Phaser.Math.Between(80, 250);

        // Decide height first to constrain gap
        const maxJumpHeight = 120; // Safe limit below abs max
        const maxDrop = 400;

        let minY = Math.max(150, this.lastPlatformY - maxJumpHeight);
        let maxY = Math.min(550, this.lastPlatformY + maxDrop);

        const y = Phaser.Math.Between(minY, maxY);

        // If we are going UP significantly, reduce the gap
        let heightDiff = this.lastPlatformY - y; // Positive if going UP
        let allowedGap = baseMaxGap;

        if (heightDiff > 0) {
            // Reduce gap by factor of height rise
            // Linear approximation: if rising 100px, reduce gap significantly
            allowedGap = Math.max(minGap, baseMaxGap - heightDiff);
        }

        const gap = Phaser.Math.Between(minGap, allowedGap);

        this.addPlatform(this.nextSpawnX + gap, y, width);
        this.nextSpawnX += gap + width;
        this.lastPlatformY = y;
    }

    addPlatform(x, y, width) {
        // Create graphics texture on fly if needed or just color rect
        // We used 'ground' before. Let's make a tiled sprite or just scaled rect.
        // Arcade physics static body needs refresh if scaled.
        // x,y for static objects is center.

        if (!this.textures.exists('platform_tex')) {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            g.fillStyle(0x00ff00, 1);
            g.fillRect(0, 0, 32, 32);
            g.generateTexture('platform_tex', 32, 32);
        }

        const platform = this.platforms.create(x + width / 2, y, 'platform_tex');
        platform.setDisplaySize(width, 30);
        platform.refreshBody(); // Important for static physics bodies
    }
}
