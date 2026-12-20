# Approved sprite master

Sadra approved the front design on 20 December 2026 in the project conversation. The accepted artwork is [neutral-front-proposal.png](neutral-front-proposal.png), SHA-256 `563505c8eba300a52317dba25edde03a5574251262694e31b38f7b94c66cb635`.

| Property | Locked value |
|---|---|
| Cell | 64×64 pixels, transparent RGBA, alpha 0 or 255 |
| Pivot | (32, 59) in cell pixels, centered horizontally at the boundary immediately below the feet |
| Ground row | 58 (zero-based). Standing front and both sides touch this row |
| Default scale | 3×, nearest-neighbor |
| Outline | 1 pixel, selective dark brown |
| Lighting | Upper-left in every direction |
| Atlas order | Front, left, right |
| Front | Approved original PNG, retained unchanged |
| Side views | [Left](neutral-left.png) and [right](neutral-right.png), matching approved design |

## Palette

| Role | Hex | Role | Hex |
|---|---|---|---|
| Outline | #533523 | Deep shadow | #89523A |
| Fur | #F3D7A6 | Highlight | #FFF0CF |
| Fur shadow | #D9AE7B | Stripe | #C7764E |
| Inner ear | #E98E78 | Cheek | #F2A17F |
| Clover dark | #55752F | Clover | #7FA43F |
| Clover highlight | #AACB55 | Stem | #6F6030 |
| Bud dark | #B85C58 | Bud | #E37C72 |
| Bud highlight | #F3A08A | Eye | #39251C |

Source files in [pixel-art](../source/pixel-art/) reproduce the PNGs. Run `python3 -B assets/source/pixel-art/directional_master.py` from the repository root to regenerate the two side views, atlas and proof. This verifies the accepted front against its hash and regenerated pixels first. Keep the approved PNG intact. Use these coordinates and palette for new animation frames, allowing elevated paws during motion without changing the pivot.
