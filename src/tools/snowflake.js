import { fetchT } from '../http.js';
/**
 * Snowflake data warehouse wrapper.
 */

export async function snowflake({ action = 'query', account, user, password, warehouse, database, role, sql, ...opts }, workdir) {
  try {
    if (!account) return { error: 'Account ID required' };
    if (!user) return { error: 'User required' };
    if (!password) return { error: 'Password required' };

    const baseUrl = `https://${account}.snowflakecomputing.com`;
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };

    const basicAuth = Buffer.from(`${user}:${password}`).toString('base64');
    headers['Authorization'] = `Basic ${basicAuth}`;

    switch (action) {
      case 'query': {
        if (!sql) return { error: 'SQL query required' };
        const body = { sqlText: sql, warehouse: opts.warehouse || warehouse, database: opts.database || database, schema: opts.schema || 'PUBLIC', role: opts.role || role };
        const res = await fetchT(`${baseUrl}/api/v2/statements`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'databases': {
        const res = await fetchT(`${baseUrl}/api/v2/databases`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'warehouses': {
        const res = await fetchT(`${baseUrl}/api/v2/warehouses`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'schemas': {
        if (!database) return { error: 'Database required' };
        const res = await fetchT(`${baseUrl}/api/v2/databases/${database}/schemas`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'tables': {
        if (!database || !opts.schema) return { error: 'Database and schema required' };
        const res = await fetchT(`${baseUrl}/api/v2/databases/${database}/schemas/${opts.schema}/tables`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'columns': {
        if (!database || !opts.schema || !opts.table) return { error: 'Database, schema, and table required' };
        const res = await fetchT(`${baseUrl}/api/v2/databases/${database}/schemas/${opts.schema}/tables/${opts.table}/columns`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'roles': {
        const res = await fetchT(`${baseUrl}/api/v2/roles`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'users': {
        const res = await fetchT(`${baseUrl}/api/v2/users`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'warehouse-status': {
        if (!opts.warehouse) return { error: 'Warehouse required' };
        const res = await fetchT(`${baseUrl}/api/v2/warehouses/${opts.warehouse}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'suspend-warehouse': {
        if (!opts.warehouse) return { error: 'Warehouse required' };
        const res = await fetchT(`${baseUrl}/api/v2/warehouses/${opts.warehouse}/suspend`, { method: 'POST', headers });
        return { content: `Warehouse suspended: ${opts.warehouse}`, status: res.status };
      }

      case 'resume-warehouse': {
        if (!opts.warehouse) return { error: 'Warehouse required' };
        const res = await fetchT(`${baseUrl}/api/v2/warehouses/${opts.warehouse}/resume`, { method: 'POST', headers });
        return { content: `Warehouse resumed: ${opts.warehouse}`, status: res.status };
      }

      case 'create-warehouse': {
        if (!opts.warehouse) return { error: 'Warehouse name required' };
        const body = { name: opts.warehouse, warehouseSize: opts.warehouseSize || 'X-Small', autoSuspend: opts.autoSuspend || 60, autoResume: opts.autoResume !== false, initiallySuspended: opts.initiallySuspended || false };
        const res = await fetchT(`${baseUrl}/api/v2/warehouses`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Warehouse created: ${opts.warehouse}`, status: res.status };
      }

      case 'delete-warehouse': {
        if (!opts.warehouse) return { error: 'Warehouse name required' };
        const res = await fetchT(`${baseUrl}/api/v2/warehouses/${opts.warehouse}`, { method: 'DELETE', headers });
        return { content: `Warehouse deleted: ${opts.warehouse}`, status: res.status };
      }

      default:
        return { error: `Unknown Snowflake action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}