/**
 * Debug logging system for TermBeat
 * Provides configurable logging with different levels and output targets
 */

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error';
export type LogContext = 'app' | 'state' | 'audio' | 'chart' | 'ui' | 'file';

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  context: LogContext;
  message: string;
  data?: any;
  error?: Error;
}

export interface LoggerConfig {
  enabled: boolean;
  level: LogLevel;
  contexts: LogContext[];
  outputToFile: boolean;
  outputToConsole: boolean;
  logFilePath?: string;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  trace: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4
};

class DebugLogger {
  private config: LoggerConfig;
  private logEntries: LogEntry[] = [];

  constructor(config: Partial<LoggerConfig> = {}) {
    const outputToFile = process.env.TERMBEAT_LOG_FILE === 'true';

    // When file logging is enabled, disable console output to avoid interfering with TUI
    // Only allow console output when file logging is disabled (for development debugging)
    const outputToConsole = outputToFile
      ? false
      : process.env.TERMBEAT_LOG_CONSOLE !== 'false';

    this.config = {
      enabled: process.env.TERMBEAT_DEBUG === 'true' || process.env.NODE_ENV === 'development',
      level: (process.env.TERMBEAT_LOG_LEVEL as LogLevel) || 'debug',
      contexts: process.env.TERMBEAT_LOG_CONTEXTS
        ? (process.env.TERMBEAT_LOG_CONTEXTS.split(',') as LogContext[])
        : ['app', 'state', 'audio', 'chart', 'ui', 'file'],
      outputToConsole,
      outputToFile,
	      logFilePath: process.env.TERMBEAT_LOG_PATH ?? './termbeat-debug.log',
      ...config
    };
  }

  private shouldLog(level: LogLevel, context: LogContext): boolean {
    if (!this.config.enabled) {return false;}
    if (!this.config.contexts.includes(context)) {return false;}
    return LOG_LEVELS[level] >= LOG_LEVELS[this.config.level];
  }

  private formatLogEntry(entry: LogEntry): string {
    const timestamp = entry.timestamp.toISOString();
    const level = entry.level.toUpperCase().padEnd(5);
    const context = entry.context.toUpperCase().padEnd(5);
    
    let message = `[${timestamp}] ${level} [${context}] ${entry.message}`;
    
    if (entry.data) {
      message += `\n  Data: ${JSON.stringify(entry.data, null, 2)}`;
    }
    
    if (entry.error) {
      message += `\n  Error: ${entry.error.message}`;
      if (entry.error.stack) {
        message += `\n  Stack: ${entry.error.stack}`;
      }
    }
    
    return message;
  }

  private async writeToFile(entry: LogEntry): Promise<void> {
    if (!this.config.outputToFile || !this.config.logFilePath) {return;}
    
    try {
      const fs = await import('fs/promises');
      const message = `${this.formatLogEntry(entry)}\n`;
      await fs.appendFile(this.config.logFilePath, message, 'utf8');
    } catch (error) {
      // Fallback to console if file writing fails
      console.error('Failed to write to log file:', error);
    }
  }

  private writeToConsole(entry: LogEntry): void {
    if (!this.config.outputToConsole) {return;}
    
    const message = this.formatLogEntry(entry);
    
    switch (entry.level) {
      case 'error':
        console.error(message);
        break;
      case 'warn':
        console.warn(message);
        break;
      case 'info':
        console.info(message);
        break;
      case 'debug':
      case 'trace':
      default:
        console.log(message);
        break;
    }
  }

  private log(level: LogLevel, context: LogContext, message: string, data?: any, error?: Error): void {
    if (!this.shouldLog(level, context)) {return;}

    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      context,
      message,
      data,
      error
    };

    this.logEntries.push(entry);
    
    // Keep only last 1000 entries in memory
    if (this.logEntries.length > 1000) {
      this.logEntries = this.logEntries.slice(-1000);
    }

    this.writeToConsole(entry);
    this.writeToFile(entry).catch(() => {}); // Fire and forget
  }

  /**
   * Reconfigure logger with new settings
   * Useful for updating configuration after environment variables are set
   */
  public reconfigure(config?: Partial<LoggerConfig>): void {
    const outputToFile = process.env.TERMBEAT_LOG_FILE === 'true';

    // When file logging is enabled, disable console output to avoid interfering with TUI
    // Only allow console output when file logging is disabled (for development debugging)
    const outputToConsole = outputToFile
      ? false
      : process.env.TERMBEAT_LOG_CONSOLE !== 'false';

    this.config = {
      enabled: process.env.TERMBEAT_DEBUG === 'true' || process.env.NODE_ENV === 'development',
      level: (process.env.TERMBEAT_LOG_LEVEL as LogLevel) || 'debug',
      contexts: process.env.TERMBEAT_LOG_CONTEXTS
        ? (process.env.TERMBEAT_LOG_CONTEXTS.split(',') as LogContext[])
        : ['app', 'state', 'audio', 'chart', 'ui', 'file'],
      outputToConsole,
      outputToFile,
      logFilePath: process.env.TERMBEAT_LOG_PATH ?? './termbeat-debug.log',
      ...config
    };
  }

  // Public logging methods
  trace(context: LogContext, message: string, data?: any): void {
    this.log('trace', context, message, data);
  }

  debug(context: LogContext, message: string, data?: any): void {
    this.log('debug', context, message, data);
  }

  info(context: LogContext, message: string, data?: any): void {
    this.log('info', context, message, data);
  }

  warn(context: LogContext, message: string, data?: any, error?: Error): void {
    this.log('warn', context, message, data, error);
  }

  error(context: LogContext, message: string, data?: any, error?: Error): void {
    this.log('error', context, message, data, error);
  }

  // Utility methods
  isEnabled(): boolean {
    return this.config.enabled;
  }

  getConfig(): LoggerConfig {
    return { ...this.config };
  }

  getRecentLogs(count: number = 50): LogEntry[] {
    return this.logEntries.slice(-count);
  }

  clearLogs(): void {
    this.logEntries = [];
  }
}

// Create singleton instance
export const logger = new DebugLogger();

// Export factory function for creating custom loggers
export function createLogger(config: Partial<LoggerConfig>): DebugLogger {
  return new DebugLogger(config);
}
