/* =====================================================================
   SOS Studio asset data.
   Easiest way to edit: open admin.html, change things, click
   "Download assets.js", then replace this file on your host.
   (You can also edit this file by hand.)
   ===================================================================== */
window.SOS_STORE_URL = "#"; // TODO: your Unity Asset Store URL
window.SOS_ASSETS = [
  {
    id: "volumetric-lights-pro",
    name: "Volumetric Lights Pro",
    status: "live",
    featured: true,
    image: "",               // e.g. "img/volumetric-lights-pro.jpg"
    glyph: "VL",
    storeUrl: window.SOS_STORE_URL,
    description: "Unity 6 URP raymarched volumetric lighting with a vehicle light rig, live insect swarms, 24 presets, and a 5-minute Setup Wizard.",
    tags: ["Unity 6", "URP", "Raymarched", "24 Presets", "Setup Wizard"],
    docs: {
      intro: "Add convincing light shafts and haze to your URP scene. Run the Setup Wizard, then drive vehicle lights from code.",
      steps: [   // placeholders: match your real menu names
        "<strong>Import the package.</strong> In Package Manager, open My Assets and import Volumetric Lights Pro into a Unity 6 URP project.",
        "<strong>Open the Setup Wizard.</strong> Find it in the Tools menu. It checks your project and lists anything to fix.",
        "<strong>Apply the renderer feature.</strong> Let the wizard add the volumetric feature to your active URP Renderer asset.",
        "<strong>Pick a preset.</strong> Choose one of 24 presets: fog, god rays, night headlights, and more.",
        "<strong>Press Play.</strong> Add a Light to the volume and tune density and scattering in the inspector."
      ],
      codeIntro: "Example usage. Adjust type and method names to match the shipped API.",
      code: `using UnityEngine;
using SOSStudio.VolumetricLights; // namespace example

public class CarLights : MonoBehaviour
{
    [SerializeField] VehicleLightRig rig;

    void Update()
    {
        // Toggle headlights
        if (Input.GetKeyDown(KeyCode.H))
            rig.SetHeadlights(!rig.HeadlightsOn);

        // Scale beam intensity (0 to 1)
        rig.SetIntensity(0.8f);

        // Brake lights follow input
        rig.SetBrakeLights(Input.GetKey(KeyCode.Space));
    }
}`,
      notes: [
        "Built for <code>Unity 6</code> and the URP <code>Render Graph</code> path. Keep <code>Compatibility Mode</code> disabled in Graphics settings.",
        "The effect runs as a <code>ScriptableRendererFeature</code> on your URP Renderer asset.",
        "If nothing appears, confirm the feature is enabled on the Renderer used by your camera's URP asset.",
        "On mobile, start from a lower-cost preset and reduce raymarch steps."
      ]
    }
  },
  { id: "soon-1", name: "Upcoming URP Tool", status: "soon", glyph: "SOS",
    description: "A new production-ready tool for Unity URP is in development.", tags: ["URP", "In development"] },
  { id: "soon-2", name: "Upcoming Shader Pack", status: "soon", glyph: "SOS",
    description: "A collection of optimized custom shaders for Unity URP is in development.", tags: ["Shaders", "In development"] }
];
