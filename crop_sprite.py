from PIL import Image
import sys

def crop_image(input_path, output_path):
    try:
        img = Image.open(input_path)
        img = img.convert("RGBA")
        
        # Get bounding box of non-transparent pixels
        bbox = img.getbbox()
        
        if bbox:
            print(f"Found content at: {bbox}")
            cropped = img.crop(bbox)
            
            # Use the cropped image dimensions to decide if we need resizing
            # But for now, just saving the crop is usually enough if the generation was a strip
            print(f"Cropped size: {cropped.size}")
            
            cropped.save(output_path)
            print(f"Saved cropped image to {output_path}")
        else:
            print("Image is completely transparent!")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    crop_image("assets/madeline.png", "assets/madeline.png")
