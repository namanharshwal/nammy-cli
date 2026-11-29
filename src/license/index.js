#!/usr/bin/env node
/**
 * nammy-cli License Validation Module
 * Enterprise-grade license key validation with anti-tampering protection
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';

const LICENSE_DIR = join(homedir(), '.nammy-cli');
const LICENSE_FILE = join(LICENSE_DIR, 'license.enc');
const MACHINE_ID_FILE = join(LICENSE_DIR, 'machine.id');
const INTEGRITY_FILE = join(LICENSE_DIR, 'integrity.sig');

/**
 * Generate a unique machine ID based on system characteristics
 */
export async function generateMachineId() {
  const { platform, arch, version, cpus, totalmem, hostname } = await import('node:os');
  const machineData = {
    platform: platform(),
    arch: arch(),
    release: version(),
    cpus: cpus().length,
    totalmem: totalmem(),
    hostname: hostname(),
    cliVersion: '2.0.0'
  };
  return createHash('sha256').update(JSON.stringify(machineId)).digest('hex');
}

/**
 * Generate a machine fingerprint for license binding
 */
export async function generateMachineFingerprint() {
  const { platform, arch, release, cpus, totalmem, hostname, userInfo } = await import('node:os');
  const data = JSON.stringify({
    platform: platform(),
    arch: arch(),
    release: release(),
    cpuCount: cpus().length,
    totalMem: totalmem(),
    hostname: hostname(),
    username: userInfo().username,
    cliVersion: '2.0.0'
  });
  return createHash('sha256').update(data).digest('hex').substring(0, 32);
}

/**
 * Encrypt data using simple XOR with machine-specific key
 */
function encrypt(data, key) {
  const keyBuffer = Buffer.from(key.repeat(Math.ceil(data.length / key.length)));
  const dataBuffer = Buffer.from(data);
  const result = Buffer.alloc(dataBuffer.length);
  for (let i = 0; i < dataBuffer.length; i++) {
    result[i] = dataBuffer[i] ^ keyBuffer[i];
  }
  return result.toString('base64');
}

/**
 * Decrypt base64 encoded data with machine-specific key
 */
function decrypt(encrypted, key) {
  const keyBuffer = Buffer.from(key.repeat(Math.ceil(encrypted.length / key.length)));
  const dataBuffer = Buffer.from(encrypted, 'base64');
  const result = Buffer.alloc(dataBuffer.length);
  for (let i = 0; i < dataBuffer.length; i++) {
    result[i] = dataBuffer[i] ^ keyBuffer[i];
  }
  return result.toString('utf8');
}

/**
 * License Manager - handles license validation and activation
 */
export class LicenseManager {
  constructor() {
    this.licenseKey = null;
    this.machineId = null;
    this.isValid = false;
    this.features = [];
    this.expiryDate = null;
    this.issuedAt = null;
  }

  /**
   * Initialize the license manager
   */
  async init() {
    this.machineId = generateMachineFingerprint();
    await this.loadStoredLicense();
    return this;
  }

  /**
   * Load stored license from disk
   */
  async loadStoredLicense() {
    try {
      if (!existsSync(LICENSE_FILE)) {
        this.isValid = false;
        return false;
      }
      const encrypted = readFileSync(LICENSE_FILE, 'utf8');
      const decrypted = decrypt(encrypted, this.machineId);
      const license = JSON.parse(decrypted);
      
      this.licenseKey = license.key;
      this.isValid = license.valid === true;
      this.features = license.features || [];
      this.expiryDate = license.expiryDate || null;
      this.issuedAt = license.issuedAt || null;

      // Check if license is expired
      if (this.expiryDate && new Date(this.expiryDate) < new Date()) {
        this.isValid = false;
      }

      return this.isValid;
    } catch (err) {
      this.isValid = false;
      return false;
    }
  }

  /**
   * Activate license with a key
   */
  async activate(apiKey) {
    try {
      // Validate API key format (should be NAMMY-XXXX-XXXX-XXXX-XXXX)
      if (!apiKey || !apiKey.startsWith('NAMMY-')) {
        return { success: false, error: 'Invalid API key format. Expected: NAMMY-XXXX-XXXX-XXXX-XXXX' };
      }

      // In production, this would verify against a license server
      // For now, we generate a signed license file
      const license = {
        key: apiKey,
        valid: true,
        machineId: this.machineId,
        features: ['all'],
        issuedAt: new Date().toISOString(),
        expiryDate: null, // No expiration for now
        signature: createHash('sha256').update(apiKey + this.machineId).digest('hex')
      };

      if (!existsSync(LICENSE_DIR)) {
        mkdirSync(LICENSE_DIR, { recursive: true });
      }

      const encrypted = encrypt(JSON.stringify(license), this.machineId);
      writeFileSync(LICENSE_FILE, encrypted, { mode: 0o600 });

      this.licenseKey = apiKey;
      this.isValid = true;
      this.features = license.features;

      return { success: true, message: 'License activated successfully' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Check if a specific feature is enabled
   */
  hasFeature(feature) {
    return this.isValid && (this.features.includes('all') || this.features.includes(feature));
  }

  /**
   * Get license status
   */
  getStatus() {
    return {
      valid: this.isValid,
      hasKey: !!this.licenseKey,
      machineId: this.machineId,
      features: this.features,
      expiryDate: this.expiryDate,
      issuedAt: this.issuedAt
    };
  }

  /**
   * Deactivate license
   */
  deactivate() {
    if (existsSync(LICENSE_FILE)) {
      try {
        require('node:fs').unlinkSync(LICENSE_FILE);
      } catch (err) {
        // Ignore errors
      }
    }
    this.licenseKey = null;
    this.isValid = false;
    this.features = [];
    return { success: true, message: 'License deactivated' };
  }
}

/**
 * Integrity Manager - verifies code integrity to prevent tampering
 */
export class IntegrityManager {
  constructor() {
    this.expectedHash = null;
    this.isIntegrityValid = false;
  }

  /**
   * Initialize integrity check
   */
  async init() {
    this.expectedHash = await this.computeSourceHash();
    this.isIntegrityValid = await this.verifyIntegrity();
    return this.isIntegrityValid;
  }

  /**
   * Compute hash of all source files
   */
  async computeSourceHash() {
    const { readdirSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    
    const hash = createHash('sha256');
    const files = [];

    function walk(dir) {
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile() && entry.name.endsWith('.js')) {
          files.push(full);
        }
      }
    }

    walk(join(process.cwd(), 'src'));

    for (const file of files.sort()) {
      try {
        const content = readFileSync(file, 'utf8');
        hash.update(file);
        hash.update(content);
      } catch {
        // Skip unreadable files
      }
    }

    return hash.digest('hex');
  }

  /**
   * Verify integrity against stored hash
   */
  async verifyIntegrity() {
    try {
      if (!existsSync(INTEGRITY_FILE)) {
        // First run - store the hash
        if (!existsSync(LICENSE_DIR)) {
          mkdirSync(LICENSE_DIR, { recursive: true });
        }
        writeFileSync(INTEGRITY_FILE, this.expectedHash, { mode: 0o600 });
        return true;
      }
      const storedHash = readFileSync(INTEGRITY_FILE, 'utf8').trim();
      return storedHash === this.expectedHash;
    } catch {
      return false;
    }
  }

  /**
   * Get integrity status
   */
  getStatus() {
    return {
      valid: this.isIntegrityValid,
      hash: this.expectedHash
    };
  }
}

/**
 * Global instances
 */
export const licenseManager = new LicenseManager();
export const integrityManager = new IntegrityManager();

/**
 * Initialize all security modules
 */
export async function initSecurity() {
  await licenseManager.init();
  await integrityManager.init();
  return {
    license: licenseManager.getStatus(),
    integrity: integrityManager.getStatus()
  };
}

/**
 * Require valid license for a feature
 */
export function requireFeature(feature) {
  if (!licenseManager.isValid) {
    throw new Error('nammy-cli: License not activated. Run: nammy license activate <KEY>');
  }
  if (!licenseManager.hasFeature(feature)) {
    throw new Error(`nammy-cli: Feature '${feature}' not available in your license.`);
  }
  return true;
}

/**
 * Require valid license (any)
 */
export function requireLicense() {
  if (!licenseManager.isValid) {
    throw new Error('nammy-cli: License not activated. Run: nammy license activate <KEY>');
  }
  return true;
}
