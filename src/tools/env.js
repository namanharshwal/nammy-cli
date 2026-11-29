/**
 * Env tool — read environment variables.
 * Lets nammy inspect the environment for API keys, paths, config.
 */

export async function env({ name }, workdir) {
  try {
    if (name) {
      const value = process.env[name];
      if (value === undefined) {
        return { content: `Environment variable '${name}' is not set.` };
      }
      const isSecret = /key|token|secret|password|api/i.test(name);
      return {
        content: isSecret ? `***set (${value.length} chars)***` : value,
      };
    }
    const safe = Object.keys(process.env)
      .filter((k) => !/key|token|secret|password/i.test(k))
      .sort()
      .map((k) => `${k}=${process.env[k]}`)
      .join('\n');
    return { content: safe || '(no environment variables)' };
  } catch (err) {
    return { error: err.message };
  }
}
