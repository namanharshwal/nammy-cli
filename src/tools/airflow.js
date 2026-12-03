import { fetchT } from '../http.js';
/**
 * Apache Airflow wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function airflow({ action = 'dags', host = 'http://localhost:8080', username, password, ...opts }, workdir) {
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (username && password) {
      headers['Authorization'] = 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');
    }

    switch (action) {
      case 'dags': {
        const res = await fetchT(`${baseUrl}/api/v1/dags`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.dags?.map(d => ({ dag_id: d.dag_id, is_paused: d.is_paused, description: d.description, last_parsed: d.last_parsed })), null, 2), data: data.dags };
      }

      case 'dag': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'dag-runs': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/dagRuns?limit=${opts.limit || 25}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.dag_runs?.map(r => ({ dag_run_id: r.dag_run_id, state: r.state, execution_date: r.execution_date, start_date: r.start_date, end_date: r.end_date })), null, 2), data: data.dag_runs };
      }

      case 'trigger-dag': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const body = { conf: opts.conf || {} };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/dagRuns`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `DAG triggered: ${data.dag_run_id}`, data };
      }

      case 'delete-dag': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}`, { method: 'DELETE', headers });
        return { content: `DAG deleted: ${res.status}`, status: res.status };
      }

      case 'pause-dag': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/paused`, { method: 'PATCH', headers, body: JSON.stringify({ is_paused: true }) });
        return { content: `DAG paused: ${opts.dag_id}`, status: res.status };
      }

      case 'unpause-dag': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/paused`, { method: 'PATCH', headers, body: JSON.stringify({ is_paused: false }) });
        return { content: `DAG unpaused: ${opts.dag_id}`, status: res.status };
      }

      case 'task-instances': {
        if (!opts.dag_id || !opts.execution_date) return { error: 'DAG ID and execution date required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/dagRuns/${opts.execution_date}/taskInstances`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.task_instances?.map(t => ({ task_id: t.task_id, state: t.state, start_date: t.start_date, end_date: t.end_date, duration: t.duration })), null, 2), data: data.task_instances };
      }

      case 'task-instance': {
        if (!opts.dag_id || !opts.execution_date || !opts.task_id) return { error: 'DAG ID, execution date, and task ID required' };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/dagRuns/${opts.execution_date}/taskInstances/${opts.task_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'clear-task-instances': {
        if (!opts.dag_id) return { error: 'DAG ID required' };
        const body = { dry_run: opts.dry_run !== false, task_ids: opts.task_ids || [] };
        const res = await fetchT(`${baseUrl}/api/v1/dags/${opts.dag_id}/clearTaskInstances`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        return { content: `Task instances cleared: ${res.status}`, status: res.status };
      }

      case 'import-error': {
        if (!opts.file_path) return { error: 'File path required' };
        const res = await fetchT(`${baseUrl}/api/v1/importErrors/${opts.file_path}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'delete-import-error': {
        if (!opts.file_path) return { error: 'File path required' };
        const res = await fetchT(`${baseUrl}/api/v1/importErrors/${opts.file_path}`, { method: 'DELETE', headers });
        return { content: `Import error deleted: ${res.status}`, status: res.status };
      }

      case 'config': {
        const res = await fetchT(`${baseUrl}/api/v1/config`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'version': {
        const res = await fetchT(`${baseUrl}/api/v1/version`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      default:
        return { error: `Unknown Airflow action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}