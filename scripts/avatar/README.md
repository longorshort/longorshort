# Avatar bake
Turns MakeHuman community assets (CC0, public domain) into the small files in `/av` that `avatar3d.js` loads.
Run `python3 items.py` for shapes and `python3 tex.py` for photos. Needs numpy, scipy and Pillow, and the MakeHuman asset packs unpacked next to the scripts.
Hair is not baked: `avatar3d.js` grows it strand by strand in the browser.
Shop characters are sculpted in code: `python characters.py tiger lion bear wolf bull eagle shark alien skull` writes `/av/c_*.bin` and needs only numpy. Marble Statue, Solid Gold and Android are surfaces in `avatar3d.js`. The pictures in `/av/shop` are `AV3.shot(look,'shape',2)`, so redo them when a character changes.
