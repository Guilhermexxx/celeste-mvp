from PIL import Image

def force_resize(input_path, output_path):
    try:
        img = Image.open(input_path)
        # Resize to 128x32 using Nearest Neighbor to preserve pixel art hard edges
        img = img.resize((128, 32), Image.Resampling.NEAREST)
        img.save(output_path)
        print(f"Resized {input_path} to 128x32 and saved to {output_path}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    force_resize("assets/madeline.png", "assets/madeline.png")
