# NEAS Sentinel — original humanoid concept

## Provenance
This is an original NEAS visual concept authored for the NEAS APEX repository. It does not include or reproduce the APEX Humanoid source kit, artwork, animation code, sound effects, brand marks, or other third-party assets.

The public reference https://apex-eng.ai/apex/humanoid is used only as a high-level product reference for the general idea of a humanoid interface with separately integrated AI and optional camera functionality. The reference vendor describes its finished visual source as a separately licensed product. NEAS has not represented that it owns or has licensed that source.

## Initial implementation
- Route: `/humanoid`
- Visual: static geometric NEAS Sentinel portrait using original SVG paths and CSS.
- State: static standby preview only.
- Assembly: separate planned phase; not activated.
- Camera: separate optional future phase; no camera API, permission prompt, tracking worker, or device access is started.
- No animation loop, microphone, or AI endpoint is added in this visual-only phase.

Any later assembly, animation, camera, microphone, or AI connection must be a separate reviewed change, with explicit user permission for device access and existing NEAS security/data boundaries preserved.
