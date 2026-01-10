export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, 'player');

        scene.add.existing(this);
        scene.physics.add.existing(this);

        // Graphics for player if no sprite
        if (!scene.textures.exists('player')) {
            const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
            graphics.fillStyle(0xff0000, 1);
            graphics.fillRect(0, 0, 32, 32);
            graphics.generateTexture('player', 32, 32);
        }
        this.setTexture('player');
        this.setScale(0.25); // Scale down large sprite to ~40px height

        // Physics Config
        this.setCollideWorldBounds(false);
        this.body.setSize(100, 200); // Set hitbox relative to unscaled frame
        this.body.setOffset(28, 0);
        this.setGravityY(0); // Gravity is managed by scene config, but we might tweak it


        // Input
        this.cursors = scene.input.keyboard.createCursorKeys();
        this.keys = scene.input.keyboard.addKeys({
            jump: Phaser.Input.Keyboard.KeyCodes.SPACE,
            grab: Phaser.Input.Keyboard.KeyCodes.C,
            dash: Phaser.Input.Keyboard.KeyCodes.X
        });

        // Stats / Flags
        this.speed = 250;
        this.jumpForce = 550;
        this.canDash = true;
        this.dashSpeed = 700;
        this.isDashing = false;
        this.dashTime = 0;

        // Wall Climb Stats
        this.isWallClimbing = false;
        this.wallClimbSpeed = 150;
        this.maxStamina = 100;
        this.currentStamina = 100;
        this.staminaDrainRate = 1.0; // Drain 1.0 per tick
        // Animations
        if (!scene.anims.exists('idle')) {
            scene.anims.create({
                key: 'idle',
                frames: scene.anims.generateFrameNumbers('player', { start: 0, end: 0 }),
                frameRate: 10,
                repeat: -1
            });
            scene.anims.create({
                key: 'run',
                frames: scene.anims.generateFrameNumbers('player', { start: 1, end: 2 }),
                frameRate: 8,
                repeat: -1
            });
            scene.anims.create({
                key: 'jump',
                frames: scene.anims.generateFrameNumbers('player', { start: 3, end: 3 }),
                frameRate: 10,
                repeat: -1
            });
        }
    }

    update(time, delta) {
        if (this.isDashing) {
            this.handleDash(time);
            return;
        }

        const onGround = this.body.blocked.down;
        const onWall = (this.body.blocked.left || this.body.blocked.right) && !onGround;

        // Reset Dash on Ground
        if (onGround) {
            this.canDash = true;
            this.isWallClimbing = false;
            this.currentStamina = this.maxStamina; // Reset stamina
        }

        // Dash Input
        if (Phaser.Input.Keyboard.JustDown(this.keys.dash) && this.canDash && !this.isWallClimbing) {
            this.startDash();
            return;
        }

        // Wall Climb Logic
        if (onWall && this.keys.grab.isDown && this.currentStamina > 0) {
            this.handleWallGrab();
        } else if (onWall && this.cursors.up.isDown && this.currentStamina > 0) {
            // "Default" behavior: if pressing UP against wall, climb
            this.handleWallClimb();
        } else {
            this.isWallClimbing = false;
            this.body.allowGravity = true; // Ensure gravity is back if we let go
            this.handleMovement(onGround);
        }

        // Animation State
        if (this.isWallClimbing) {
            // wall climb anim
            this.anims.play('jump', true);
        } else if (!onGround) {
            this.anims.play('jump', true);
        } else {
            if (this.body.velocity.x !== 0) {
                this.anims.play('run', true);
            } else {
                this.anims.play('idle', true);
            }
        }

        // Flip Sprite
        if (this.body.velocity.x < 0) this.setFlipX(true);
        else if (this.body.velocity.x > 0) this.setFlipX(false);
    }

    handleMovement(onGround) {
        // Horizontal Movement
        if (this.cursors.left.isDown) {
            this.setVelocityX(-this.speed);
        } else if (this.cursors.right.isDown) {
            this.setVelocityX(this.speed);
        } else {
            this.setVelocityX(0);
        }

        // Jump
        if (Phaser.Input.Keyboard.JustDown(this.cursors.up) && onGround) { // or C
            this.setVelocityY(-this.jumpForce);
        } else if (Phaser.Input.Keyboard.JustDown(this.keys.jump) && onGround) {
            this.setVelocityY(-this.jumpForce);
        }
    }

    startDash() {
        this.isDashing = true;
        this.canDash = false;

        // Determine direction
        let dashX = 0;
        let dashY = 0;

        if (this.cursors.left.isDown) dashX = -1;
        else if (this.cursors.right.isDown) dashX = 1;

        if (this.cursors.up.isDown) dashY = -1;
        else if (this.cursors.down.isDown) dashY = 1;

        // Default dash direction if no key pressed (facing direction could be better but let's assume right)
        if (dashX === 0 && dashY === 0) {
            dashX = this.body.velocity.x >= 0 ? 1 : -1;
        }

        // Apply velocity
        this.setVelocity(dashX * this.dashSpeed, dashY * this.dashSpeed);
        this.body.allowGravity = false; // Disable gravity during dash

        this.scene.time.delayedCall(150, () => {
            this.isDashing = false;
            this.body.allowGravity = true;
            this.setVelocity(0, 0); // Stop after dash? Or keep momentum. Celeste stops/slows.
        });
    }

    handleDash(time) {
        // Just wait for timer, visual effects here
    }

    handleWallClimb() {
        this.isWallClimbing = true;
        this.setVelocityY(-this.wallClimbSpeed);
        this.currentStamina -= this.staminaDrainRate;
    }

    handleWallGrab() {
        this.isWallClimbing = true;
        this.body.allowGravity = false;

        // Stick to wall: force velocity towards the wall
        if (this.body.blocked.left) {
            this.setVelocityX(-50);
        } else if (this.body.blocked.right) {
            this.setVelocityX(50);
        }

        if (this.cursors.up.isDown) {
            this.setVelocityY(-this.wallClimbSpeed);
            this.currentStamina -= this.staminaDrainRate;
        } else if (this.cursors.down.isDown) {
            this.setVelocityY(this.wallClimbSpeed);
            this.currentStamina -= this.staminaDrainRate;
        } else {
            this.setVelocityY(0); // Hold position
            this.currentStamina -= (this.staminaDrainRate * 0.2); // Holding drains less
        }
    }
}
