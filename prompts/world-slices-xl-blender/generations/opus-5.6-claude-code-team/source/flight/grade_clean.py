"""world/grade.py with the light passes of the night balance denoised first (flight/clean_lights.py). Same arguments. For the small preview, where their noise covers everything else."""
import os; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); p = os.path.join(R, "world", "grade.py"); t = open(p, encoding="utf-8").read(); a, b = t.split('\nif __name__ == "__main__":', 1)
patch = "\nfrom clean_lights import clean_rgb\n_bal = balance\ndef balance(rgb, core, star, ball, n, L): return _bal(rgb, *((core, star, ball) if core is None else (clean_rgb(x) for x in (core, star, ball))), n, L)\n"
exec(compile(a + patch + '\nif __name__ == "__main__":' + b, p, "exec"), {"__name__": "__main__", "__file__": p})
