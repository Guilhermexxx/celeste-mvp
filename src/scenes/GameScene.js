import Player from '../entities/Player.js';

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        this.load.spritesheet('player', 'assets/madeline.png', { frameWidth: 156, frameHeight: 209 });
        this.load.image('terrain', 'assets/terrain.png');
    }

    create() {
        // ... (existing code, ensure update refers correctly) 
        // We will update the method addPlatform below and preload here.
        // But since this tool is contiguous block editing, I need to match the target content exactly or do sections.
        // Let's do preload first.
    }
    // Wait, I can't edit non-contiguous blocks with replace_file_content.
    // I will target preload first.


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
        this.addPlatform(0, this.groundLevel, 800); // Start platform
        this.nextSpawnX = 800;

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
        // 30% chance for a wall (vertical obstacle)
        const isWall = Phaser.Math.Between(0, 100) < 30;

        if (isWall) {
            const minGap = 100;
            const maxGap = 200;
            const gap = Phaser.Math.Between(minGap, maxGap);

            const wallWidth = 40;
            const wallHeight = Phaser.Math.Between(200, 400);

            // Wall top should be higher than current level to force climb
            // But ensure it is not too high to reach the side
            // Max jump is ~150.
            // We want to grab the wall.

            // Randomly decide if we go UP or DOWN, but walls usually mean UP
            const yOffset = Phaser.Math.Between(50, 200);
            let wallTopY = this.lastPlatformY - yOffset;

            // Clamp to world bounds
            wallTopY = Phaser.Math.Clamp(wallTopY, 100, 500);

            this.addPlatform(this.nextSpawnX + gap, wallTopY, wallWidth, wallHeight);

            this.nextSpawnX += gap + wallWidth;
            this.lastPlatformY = wallTopY;

        } else {
            // Regular Platform
            const minGap = 80;
            const baseMaxGap = 200;
            const width = Phaser.Math.Between(80, 250);
            const maxJumpHeight = 120;
            const maxDrop = 400;

            let minY = Math.max(150, this.lastPlatformY - maxJumpHeight);
            let maxY = Math.min(550, this.lastPlatformY + maxDrop);
            const y = Phaser.Math.Between(minY, maxY);

            let heightDiff = this.lastPlatformY - y;
            let allowedGap = baseMaxGap;
            if (heightDiff > 0) {
                allowedGap = Math.max(minGap, baseMaxGap - heightDiff);
            }
            const gap = Phaser.Math.Between(minGap, allowedGap);

            this.addPlatform(this.nextSpawnX + gap, y, width, 30);
            this.nextSpawnX += gap + width;
            this.lastPlatformY = y;
        }
    }

    addPlatform(x, y, width, height = 30) {
        if (!this.textures.exists('platform_tex')) {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            g.fillStyle(0x00ff00, 1);
            g.fillRect(0, 0, 32, 32);
            g.generateTexture('platform_tex', 32, 32);
        }

        // x,y params are deemed as Top-Left and Top-Surface
        // Phaser static body create uses Center-Center by default for positioning?
        // Actually, for staticGroup.create(x, y), it places the GAME OBJECT at x, y.
        // Default origin is 0.5.
        // So if we want 'y' to be the top, we place the center at y + height/2.
        // If we want 'x' to be left, we place center at x + width/2.

        const platform = this.platforms.create(x + width / 2, y + height / 2, 'platform_tex');
        platform.setDisplaySize(width, height);
        platform.refreshBody();
    }
}
