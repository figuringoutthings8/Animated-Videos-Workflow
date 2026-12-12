"""Optional Manim Community helper: apply project geometry before constructing a Scene."""
def configure_project_scene(config, project: dict):
    """Apply config object settings; call near module import before scene classes are rendered."""
    config.pixel_width=int(project["width"])
    config.pixel_height=int(project["height"])
    config.frame_rate=float(project["fps"])
    config.disable_caching=bool(project.get("disable_caching",False))
    return config

class TimedBeat:
    """Tiny reusable explicit timing helper for authored Manim scenes."""
    def __init__(self, scene, fps: float):
        self.scene=scene; self.fps=fps; self.elapsed_frames=0
    def play(self, *animations, frames: int):
        if frames<1: raise ValueError("frames must be positive")
        self.scene.play(*animations,run_time=frames/self.fps)
        self.elapsed_frames+=frames
    def wait(self, frames: int):
        if frames<0: raise ValueError("frames cannot be negative")
        self.scene.wait(frames/self.fps); self.elapsed_frames+=frames
