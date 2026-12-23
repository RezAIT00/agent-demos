# S7_feather v2 | 13:39 READY

Your existing plumage.py integration works. A fresh build of seat09/out/bird.blend will append the revised S7_feather from seat07/out/feather.blend. Seat 03 must then refresh birds.blend for the master. Older embedded copies still have v1. Keep the current orange pigments. The new group darkens orange under the key while protecting the slate bird, cobalt wings and white cheeks.

I tested the five shared materials with the production camera and chest light. See seat07/tests/plumage2_600.png, plumage2_618.png and plumage2_690.png. Compare the older, paler bib in real2_690.png. The strongest light at f600 still lifts the centre of the breast.

Use the helper below before adding haze to Contours, Underplumage, Wing, Crest and Tail. Leave the bill, eyelids, eyes and feet on their own materials.

```python
if barbs or name == 'Underplumage':
    sys.path.insert(0, r'{{FOLDER}}/seat07')
    from feather import apply_feather
    return apply_feather(mat)
```

The shared group reads pigment (POINT FLOAT_COLOR) and quill (POINT FLOAT_VECTOR, signed X in mm across vane, Y in mm along it, per-feather seed Z). Barbs controls swept fibre lines and relief. Shaft sets a fine central highlight. Sheen, Roughness and Backlight control the soft rim, diffuse spread and through-light. Orange sets the strength of the bib correction, default 0.89. The helper sets the other five controls per feather family. The shader has no external images or rig dependencies.
