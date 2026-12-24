/**
 * Resolve the graphics evidence browser without user-specific installation paths.
 * CI supplies PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM_EXECUTABLE.
 */
export function playwrightModuleSpecifier(env = process.env) {
  return env.PLAYWRIGHT_MODULE?.trim() || "playwright";
}

export function chromiumLaunchOptions({
  env = process.env,
  platform = process.platform,
  native = false,
} = {}) {
  const executablePath = env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?.trim();
  // Hybrid laptops may route D3D11 to integrated graphics even with a
  // discrete GPU installed. Allow explicitly selected, known ANGLE backends
  // for reproducible native-GPU evidence without changing OS graphics settings.
  const requestedAngle = env.REALISM_ANGLE?.trim();
  const angle = ["d3d11", "d3d12", "gl", "vulkan"].includes(requestedAngle)
    ? requestedAngle
    : "d3d11";
  const args = native
    ? [
        ...(platform === "win32" ? [`--use-angle=${angle}`] : []),
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        "--disable-software-rasterizer",
      ]
    : [];
  return {
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args,
  };
}
