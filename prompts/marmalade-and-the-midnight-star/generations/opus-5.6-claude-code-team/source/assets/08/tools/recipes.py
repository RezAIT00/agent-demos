"""08. Trials for mix.py: levels are brightness on white, colours as in lib/dp_light.py."""
GOLD, WARM, SKY, SNOW, MOON = "#FFB45A", "#FFCB8A", "#9DB8FF", "#C9D6FF", "#8FB4FF"


def hero(key=0.9, cool=0.14, bounce=0.30, rim=(7, 5), snow="#FFE6C8", c=GOLD, people=0.10, front=0.0):
    """The same numbers as Rig.hero()."""
    return dict(key_marmalade=0.0, rim_marmalade=0.0, t_key_r42=(0.55 * key, c), t_key_r65=(0.50 * key, c), t_key_l65=(cool, SKY), t_snow=(bounce, snow), t_rim_l=(rim[0], MOON), t_rim_r=(rim[1], GOLD), t_people=(people, WARM), t_front=(front, snow))


MIX = {
    "recipe": hero(),
    "p_b60": hero(bounce=0.60),
    "q_b90": hero(key=0.8, bounce=0.90),
    "r_front": hero(key=0.75, bounce=0.45, front=0.20),
}
