# Avatar bake
Turns MakeHuman community assets (CC0, public domain) into the small files in `/av` that `avatar3d.js` loads.
Run `python3 items.py` for shapes and `python3 tex.py` for photos. Needs numpy, scipy and Pillow, and the MakeHuman asset packs unpacked next to the scripts.
Hair is not baked: `avatar3d.js` grows it strand by strand in the browser.
