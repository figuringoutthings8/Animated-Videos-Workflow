"""Starter Manim Community scene. Confirm portrait config and installed version before use."""
from manim import *

INK = "#101722"
PAPER = "#F3EBDD"
AMBER = "#F4B544"
TEAL = "#55B8B0"
CORAL = "#E97861"

class ExamplePortraitScene(Scene):
    def construct(self):
        self.camera.background_color = INK
        title = Text("A question begins", color=PAPER, font_size=42)
        marker = Circle(radius=0.42, color=AMBER, stroke_width=7)
        marker.next_to(title, DOWN, buff=0.55)
        self.play(FadeIn(title, shift=0.15 * UP), Create(marker), run_time=1.2)
        self.wait(0.4)
        self.play(marker.animate.set_color(TEAL).scale(1.2), run_time=0.5)
        self.wait(0.3)

# For portrait output, use a Manim config appropriate to your installed version,
# for example: manim -pql --resolution 540,960 file.py ExamplePortraitScene
# Always verify the generated pixel dimensions and frame rate before assembly.
