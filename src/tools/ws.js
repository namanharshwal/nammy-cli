/**
 * WebSocket client — connect and interact with WebSocket servers.
 */

export async function websocket({ url, action = 'connect', message, waitFor = 5000 }, workdir) {
  try {
    if (!url) return { error: 'WebSocket URL required' };

    const ws = new WebSocket(url);
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        ws.close();
        resolve({ error: `Timeout after ${waitFor}ms` });
      }, waitFor);

      ws.onopen = () => {
        clearTimeout(timeout);
        if (action === 'connect') {
          resolve({ content: `Connected to ${url}`, connected: true });
        } else if (action === 'send' && message) {
          ws.send(typeof message === 'object' ? JSON.stringify(message) : String(message));
        }
      };

      ws.onmessage = (event) => {
        resolve({ content: `Received: ${event.data}`, data: event.data });
      };

      ws.onerror = (err) => {
        clearTimeout(timeout);
        resolve({ error: `WebSocket error: ${err.message}` });
      };

      ws.onclose = () => {
        clearTimeout(timeout);
      };
    });
  } catch (err) {
    return { error: err.message };
  }
}