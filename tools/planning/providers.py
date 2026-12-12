"""Provider-independent storyboard interface and deterministic no-network provider."""
from __future__ import annotations
from dataclasses import dataclass
from importlib.metadata import entry_points
from typing import Protocol

class StoryboardProvider(Protocol):
    provider_id: str
    def plan(self, script: str, project_config: dict, renderer_override: str|None=None) -> dict: ...

@dataclass
class ProviderInfo:
    provider_id: str
    provider: StoryboardProvider
    source: str

def get_provider(provider_id: str="local_rules") -> ProviderInfo:
    if provider_id in {"local_rules", "deterministic"}:
        from tools.planning.local_rules import LocalRulesProvider
        return ProviderInfo("local_rules", LocalRulesProvider(), "built-in deterministic; no network or AI dependency")
    # Optional third-party providers register an entry point named under this group.
    discovered=entry_points()
    matches=discovered.select(group="animated_videos.storyboard_providers",name=provider_id) if hasattr(discovered,"select") else [e for e in discovered.get("animated_videos.storyboard_providers",[]) if e.name==provider_id]
    for ep in matches:
        provider=ep.load()()
        if not callable(getattr(provider,"plan",None)):
            raise TypeError(f"Storyboard provider {provider_id!r} must implement plan(script, project_config, renderer_override)")
        return ProviderInfo(provider_id,provider,f"installed entry point {ep.value}")
    available=["local_rules"]
    group=discovered.select(group="animated_videos.storyboard_providers") if hasattr(discovered,"select") else discovered.get("animated_videos.storyboard_providers",[])
    available.extend(e.name for e in group)
    raise ValueError(f"Unknown storyboard provider {provider_id!r}. Available: {', '.join(sorted(set(available)))}")
