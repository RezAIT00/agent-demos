"""Who is in the pack. id: (avatar, accessories, height scale, kinds, actions, outfits[(top, bottom, skin, acc)])
Colours are linear albedo, None keeps the photographed cloth. Several outfits per person are spread over the phases."""
def h(s, k=1.0):
    v = [int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(k * (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v)
N = None
W, NAVY, GREY, BLK, KHAKI, DENIM = h("d8d4cb"), h("252f45"), h("77797a"), h("26272a"), h("a8956f"), h("4a607c")
RED, MUST, TEAL, OLIVE, RUST, SKY, PINK, CREAM = h("9c2b27"), h("c08a2a"), h("2f6f70"), h("5b5f3d"), h("a4532d"), h("7f9fbe"), h("c27d8c"), h("d6c8a8")
ASIA, TAN, BROWN, DARK, EBONY = (.96, .90, .80), (.80, .68, .55), (.62, .47, .36), (.34, .23, .17), (.24, .155, .115)
S = ("walk", "stand")
CAST = {
 # Japan
 "jp_salary1": ("Business_Male_02", (), .95, ("jp",), S + ("phone", "talk", "brolly", "brollywalk"), [(N, N, ASIA), (BLK, BLK, ASIA), (GREY, GREY, ASIA)]),
 "jp_salary2": ("Business_Male_03", (), .96, ("jp",), S + ("phone", "sit"), [(N, N, ASIA), (NAVY, NAVY, ASIA)]),
 "jp_office1": ("Business_Female_03", (), .93, ("jp",), S + ("talk", "brolly", "brollywalk"), [(N, N, ASIA), (NAVY, NAVY, ASIA), (GREY, BLK, ASIA)]),
 "jp_office2": ("Business_Female_04", (), .94, ("jp",), S + ("wave",), [(N, N, ASIA), (CREAM, BLK, ASIA)]),
 "jp_student": ("Female_Adult_12", (), .92, ("jp",), S + ("wave", "photo", "cheer"), [(N, N, ASIA), (NAVY, N, ASIA), (h("8a9a8c"), N, ASIA)]),
 "jp_man": ("Male_Adult_10", (), .95, ("jp",), S + ("photo", "wave", "cheer", "run"), [(N, N, N), (NAVY, N, N), (GREY, N, N)]),
 "jp_woman": ("Female_Adult_05", (), .92, ("jp",), S + ("photo", "sit", "brolly", "brollywalk"), [(N, N, ASIA), (W, N, ASIA), (h("8d9fb0"), N, ASIA)]),
 "jp_cook": ("Chef_Female_01", (), .93, ("jp",), S + ("work",), [(N, N, N)]),
 "jp_boy": ("Male_Child_01", (), .96, ("jp", "au", "is"), S + ("wave", "run", "cheer"), [(N, N, N), (MUST, N, N), (RED, N, N)]),
 "jp_farmer1": ("Gardener_Male_01", ("cone",), .93, ("jp_farm",), ("stoop", "stand", "walk", "squat"), [(h("39465e"), h("4b4f55"), ASIA), (h("6c6a5a"), h("3b4450"), ASIA), (N, N, ASIA)]),
 "jp_farmer2": ("Gardener_Male_01+Business_Female_03", ("cone",), .86, ("jp_farm",), ("stoop", "stand", "walk"), [(h("7e8a9c"), h("4a4a52"), ASIA), (h("a27f86"), h("3f4756"), ASIA)]),
 # Egypt
 "eg_thobe": ("Male_Adult_21", (), .97, ("eg",), S + ("sit", "talk", "stoop", "squat", "ride"), [(N, N, N), (h("8fa3b5"), N, N), (h("8b8478"), N, N), (h("6d7f86"), N, N)]),
 "eg_elder": ("Male_Adult_19", (), .96, ("eg",), S + ("sit", "talk"), [(h("b9b2a2"), N, N), (h("5d6b7a"), N, N), (N, N, N)]),
 "eg_galab": ("Male_Adult_15", (), .97, ("eg", "in"), S + ("sit", "wave", "talk", "cheer", "stoop", "squat", "run", "ride"), [(N, N, N), (h("7c93a6"), N, N), (h("9a8d75"), N, N), (h("5c6b5e"), N, N)]),
 "eg_abaya": ("Female_Adult_10", (), .95, ("eg",), S + ("carry",), [(N, N, N), (h("2d3550"), N, N), (h("4a2f3a"), N, N)]),
 "eg_woman": ("Female_Adult_06", (), .95, ("eg",), S + ("talk", "work", "carry"), [(N, N, TAN), (h("46606b"), N, TAN), (h("7a4d4a"), N, TAN)]),
 "eg_girl": ("Female_Child_02", (), .98, ("eg", "in"), S + ("wave", "run", "cheer"), [(N, N, N), (h("a2553c"), N, N), (h("b98a34"), N, N)]),
 # Iceland
 "is_parka1": ("Medical_Male_02", ("pack",), .99, ("is",), S + ("photo", "wave"), [(h("b8481f"), BLK, N), (h("a52a24"), h("33383d"), N), (h("2c5c78"), BLK, N)]),
 "is_parka2": ("Medical_Female_03", ("pack",), .98, ("is",), S + ("photo", "wave"), [(h("c79a2b"), BLK, N), (h("7e2c4e"), h("2e3338"), N), (h("3c7a74"), BLK, N)]),
 "is_jacket": ("Male_Adult_17", (), .99, ("is", "in"), S + ("photo", "cheer", "stoop"), [(N, N, N), (OLIVE, BLK, N), (RED, N, N)]),
 "is_vest": ("Male_Adult_05", ("pack",), .99, ("is", "us", "ke_safari"), S + ("photo", "sit"), [(N, N, N), (OLIVE, KHAKI, N), (h("50667a"), h("6d6250"), N)]),
 "is_leather": ("Female_Adult_04", (), .98, ("is", "ke_safari"), S + ("photo", "sit", "work"), [(N, N, N), (OLIVE, N, N), (h("8c3b2c"), N, N)]),
 # Brazil
 "br_bikini": ("Sports_Female_01", (), .97, ("br",), S + ("lie", "wave", "sit", "dance"), [(N, N, N), (BLK, BLK, TAN), (h("1f7a6c"), h("1f7a6c"), BROWN), (MUST, MUST, TAN), (RED, RED, DARK)]),
 "br_trunks": ("Sports_Male_01", (), .98, ("br",), S + ("lie", "run", "wave", "sit"), [(N, N, N), (N, h("a43a22"), BROWN), (N, h("256b8a"), TAN), (N, h("2d7a4a"), DARK), (N, MUST, BROWN)]),
 "br_tank": ("Sports_Male_04", (), .98, ("br", "au"), S + ("run", "dance", "sit", "cheer"), [(N, N, N), (W, h("27415e"), BROWN), (MUST, h("2c5a3c"), DARK), (RED, BLK, TAN)]),
 "br_shorts": ("Female_Party_02", (), .97, ("br",), S + ("dance", "wave", "cheer"), [(N, N, N), (h("c2552e"), h("d8d4cb"), N), (MUST, h("4a607c"), N), (TEAL, h("d6c8a8"), N)]),
 "br_jog": ("Sports_Female_02", (), .97, ("br", "au"), S + ("run", "cheer"), [(N, N, N), (h("b14a66"), BLK, TAN), (h("37786f"), N, BROWN)]),
 "br_boy": ("Male_Child_02", (), 1.0, ("br", "ke_safari"), S + ("run", "wave", "cheer"), [(N, N, N), (h("2e6e9a"), N, N), (h("c9a637"), N, N)]),
 "br_foot": ("Sports_Male_03", (), .98, ("br",), S + ("run", "cheer"), [(N, N, N)]),
 # United States
 "us_polo": ("Male_Adult_01", ("pack", "sunhat"), .98, ("us", "ke_safari"), S + ("photo", "sit", "cheer"), [(N, N, N), (h("7d8f6a"), N, N), (h("b86a3c"), h("77705f"), N)]),
 "us_hiker": ("Female_Adult_12", ("pack", "sunhat"), .97, ("us",), S + ("photo", "wave"), [(h("8c3f38"), KHAKI, N), (h("49708a"), h("5b5648"), N), (h("b9a27c"), OLIVE, N)]),
 "us_plaid": ("Delivery_Male_01", ("pack",), .99, ("us", "is"), S + ("photo", "cheer", "run", "stoop"), [(N, N, N)]),
 "us_shirt": ("Male_Adult_14", ("sunhat",), .98, ("us", "ke_safari"), S + ("photo", "talk", "ride"), [(N, N, N), (h("93a9b5"), N, N), (h("b8a888"), h("5f5a4b"), N)]),
 # India
 "in_kurta": ("Male_Adult_15", (), .96, ("in",), S + ("sit", "talk", "wave", "cheer", "stoop", "squat", "ride"), [(N, N, BROWN), (h("c58a2d"), N, BROWN), (h("a7432c"), N, BROWN), (h("6f8fae"), N, BROWN), (h("d0b98e"), N, BROWN)]),
 "in_salwar": ("Female_Adult_06", (), .95, ("in",), S + ("talk", "wave", "cheer", "stoop", "carry"), [(h("b0245a"), N, BROWN, h("e8b23a")), (h("d2691e"), N, BROWN, h("c23a2e")), (h("1f7f86"), N, BROWN, h("e08aa0")), (h("6a2c84"), N, BROWN, h("f0c04a"))]),
 "in_shirt": ("Male_Adult_08", (), .96, ("in",), S + ("phone", "sit", "cheer", "run", "squat"), [(N, N, (.55, .42, .33)), (W, BLK, (.5, .38, .3)), (h("b77a55"), N, (.5, .38, .3))]),
 "in_man": ("Male_Adult_14", (), .96, ("in",), S + ("talk", "run", "squat", "brolly", "brollywalk"), [(W, h("5e564a"), (.52, .40, .31)), (h("8ea2b8"), BLK, (.5, .38, .3))]),
 # Australia
 "au_red": ("Male_Adult_06", (), .99, ("au", "us"), S + ("photo", "wave", "sit", "cheer", "run"), [(N, N, N), (h("35586f"), N, N), (W, N, N)]),
 "au_tee": ("Male_Adult_16", (), .99, ("au",), S + ("photo", "sit", "cheer", "stoop"), [(N, N, N), (W, N, N), (h("7c8c74"), h("8a7c62"), N)]),
 "au_office": ("Business_Male_06", (), .99, ("au",), S + ("phone",), [(N, N, N), (SKY, N, N)]),
 "au_pink": ("Female_Adult_01", (), .98, ("au",), S + ("photo", "sit"), [(N, N, N), (W, N, N), (h("5d8aa6"), N, N)]),
 "au_grey": ("Female_Adult_08", (), .98, ("au", "br"), S + ("photo", "talk", "work"), [(N, N, N), (h("a8483e"), N, N), (CREAM, N, N)]),
 "au_green": ("Female_Adult_17", (), .98, ("au", "us"), S + ("wave", "sit", "photo", "cheer"), [(N, N, N), (W, N, N), (MUST, N, N)]),
 "au_jean": ("Male_Adult_12", (), .99, ("au", "us", "br"), S + ("talk", "photo", "stoop"), [(N, N, N), (OLIVE, N, N)]),
 "au_dress": ("Female_Adult_11", (), .97, ("au",), S + ("talk", "work"), [(N, N, N), (h("2f4b66"), N, N), (h("8d3a34"), N, N)]),
 "au_girl": ("Female_Child_01", (), .99, ("au", "is", "us"), S + ("wave", "run"), [(N, N, N), (h("d0a23a"), N, N), (h("4a86a0"), N, N)]),
 # Kenya, Maasai. "Body+Head" puts one avatar's head on another's body. Shuka, beads and staff are modelled in garments.py
 "ke_moran1": ("Sports_Male_01+Male_Adult_12", ("shuka", "beads"), 1.03, ("ke",), ("stand", "walk", "jump", "talk"), [(N, h("3a1210"), EBONY, h("8e1a14")), (N, h("3a1210"), DARK, h("a32a1a")), (N, h("3a1210"), EBONY, h("6a1430"))]),
 "ke_moran2": ("Sports_Male_01+Male_Adult_12", ("shuka", "beads"), 1.0, ("ke",), ("stand", "walk", "jump", "talk", "squat"), [(N, h("3a1210"), DARK, h("9a2016")), (N, h("3a1210"), EBONY, h("5a1a4a"))]),
 "ke_woman": ("Sports_Female_01+Business_Female_01", ("shuka", "beads"), .98, ("ke",), ("stand", "walk", "talk", "stoop", "carry"), [(h("7a1512"), h("7a1512"), DARK, h("9c2418")), (h("1a2a55"), h("1a2a55"), EBONY, h("24407c")), (h("5a1020"), h("5a1020"), DARK, h("8a1a3a"))]),
 "ke_child": ("Male_Child_02", ("shuka",), .98, ("ke",), ("stand", "walk", "run", "wave", "cheer"), [(N, N, N, h("9a2016")), (N, N, N, h("7a2a5a"))]),
 # India, saris
 "in_sari1": ("Sports_Female_02+Business_Female_01", ("sari",), .94, ("in",), ("stand", "walk", "talk", "stoop", "carry"), [(h("a02050"), N, BROWN, h("c2185b")), (h("1a5c50"), N, BROWN, h("12806a")), (h("c0641c"), N, BROWN, h("e07a1c")), (h("4c2a80"), N, BROWN, h("5b2a9c")), (h("a88a20"), N, BROWN, h("d8a81e"))]),
 # players for the match modules: one id per kit, three skins each
 "team_yel": ("Sports_Male_03", (), .98, ("team",), ("stand", "run", "cheer"), [(h("e3b81c"), h("1d3f8f"), BROWN), (h("e3b81c"), h("1d3f8f"), TAN), (h("e3b81c"), h("1d3f8f"), DARK)]),
 "team_red": ("Sports_Male_03", (), 1.0, ("team",), ("stand", "run", "cheer"), [(h("b01e1e"), h("d8d4cb"), N), (h("b01e1e"), h("d8d4cb"), BROWN), (h("b01e1e"), h("d8d4cb"), DARK)]),
 "team_white": ("Sports_Male_04", (), .99, ("team",), ("stand", "run", "cheer"), [(h("dcd9d0"), h("dcd9d0"), N), (h("dcd9d0"), h("dcd9d0"), TAN), (h("dcd9d0"), h("dcd9d0"), BROWN)]),
 "team_blue": ("Sports_Male_04", (), .97, ("team",), ("stand", "run", "cheer"), [(h("2a5fa8"), h("20242c"), DARK), (h("2a5fa8"), h("20242c"), EBONY), (h("2a5fa8"), h("20242c"), BROWN)]),
 "raft_man": ("Male_Adult_06", ("vest", "helmet"), .99, ("raft",), ("sit", "paddle", "cheer"), [(N, N, N, h("d2491c")), (h("35586f"), N, N, h("c9a01c")), (W, N, N, h("b3281e"))]),
 "raft_woman": ("Female_Adult_17", ("vest", "helmet"), .98, ("raft",), ("sit", "paddle", "cheer"), [(N, N, N, h("c9a01c")), (W, N, N, h("d2491c")), (MUST, N, N, h("2a6f9a"))]),
 "row_man": ("Sports_Male_04", (), .99, ("row",), ("sit", "row"), [(N, N, N), (W, h("27415e"), BROWN), (h("b01e1e"), BLK, TAN)]),
 "row_woman": ("Sports_Female_02", (), .97, ("row",), ("sit", "row"), [(N, N, N), (h("b14a66"), BLK, TAN), (h("37786f"), N, BROWN)]),
}
