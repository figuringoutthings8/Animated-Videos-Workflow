"""Manim Community test scene. Requires a working Manim CE installation."""
from manim import *

class GeometryBeat(Scene):
    def construct(self):
        title=Text('One shape, two measurements',font_size=40)
        circle=Circle(radius=1.5,color=BLUE,stroke_width=8)
        radius=Line(circle.get_center(),circle.point_at_angle(0),color=YELLOW,stroke_width=7)
        dot=Dot(circle.point_at_angle(0),color=YELLOW)
        label=Text('radius',font_size=28,color=YELLOW).next_to(radius,UP,buff=0.15)
        self.play(Write(title),run_time=0.7)
        self.play(title.animate.to_edge(UP),Create(circle),run_time=1.0)
        self.play(Create(radius),FadeIn(dot),Write(label),run_time=0.8)
        self.wait(0.5)
