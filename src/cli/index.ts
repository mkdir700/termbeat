#!/usr/bin/env node

/**
 * TermBeat CLI entry point
 */

import React from 'react';
import { render } from 'ink';
import { Command } from 'commander';
import { App } from '../tui/App';
import { ErrorBoundary } from '../tui/ErrorBoundary';
import { GameStateMachine } from '../game/stateMachine';
import { DEFAULT_CONFIG, DIFFICULTY_PRESETS } from '../game/types';
import { FFmpegProcessor } from '../audio/ffmpeg';
import { logger } from '../utils/logger';

const program = new Command();

program
  .name('termbeat')
  .description('A 6-lane rhythm game for the terminal')
  .version('1.0.0');

program
  .command('play')
  .description('Play a specific audio file')
  .argument('<file>', 'Audio file to play')
  .option('-d, --difficulty <level>', 'Difficulty level (easy, normal, hard)', 'normal')
  .option('-o, --offset <ms>', 'Timing offset in milliseconds', '0')
  .option('-s, --seed <number>', 'Random seed for chart generation')
  .option('--debug', 'Enable debug logging')
  .option('--log-level <level>', 'Set log level (trace, debug, info, warn, error)', 'debug')
  .option('--log-file <path>', 'Enable logging to file (default: ./termbeat-debug.log)')
  .action(async (file, options) => {
    await startGame({
      audioFile: file,
      difficulty: options.difficulty,
      offset: parseInt(options.offset),
      seed: options.seed ? parseInt(options.seed) : undefined,
      debug: options.debug,
      logLevel: options.logLevel,
      logFile: options.logFile
    });
  });

program
  .command('interactive')
  .description('Start interactive mode (default)')
  .option('-d, --difficulty <level>', 'Default difficulty level', 'normal')
  .option('-o, --offset <ms>', 'Default timing offset in milliseconds', '0')
  .option('--debug', 'Enable debug logging')
  .option('--log-level <level>', 'Set log level (trace, debug, info, warn, error)', 'debug')
  .option('--log-file <path>', 'Enable logging to file (default: ./termbeat-debug.log)')
  .action(async (options) => {
    await startGame({
      difficulty: options.difficulty,
      offset: parseInt(options.offset),
      debug: options.debug,
      logLevel: options.logLevel,
      logFile: options.logFile
    });
  });

// Default command (interactive mode)
program
  .action(async () => {
    await startGame({});
  });

interface GameOptions {
  audioFile?: string;
  difficulty?: string;
  offset?: number;
  seed?: number;
  debug?: boolean;
  logLevel?: string;
  logFile?: string; // Changed from boolean to string to accept file path
}

async function startGame(options: GameOptions) {
  try {
    // Configure debug logging BEFORE any logger calls
    if (options.debug) {
      process.env.TERMBEAT_DEBUG = 'true';
    }
    if (options.logLevel) {
      process.env.TERMBEAT_LOG_LEVEL = options.logLevel;
    }
    if (options.logFile) {
      process.env.TERMBEAT_LOG_FILE = 'true';
      // If a specific path is provided, use it; otherwise use default
      if (typeof options.logFile === 'string') {
        process.env.TERMBEAT_LOG_PATH = options.logFile;
      }
      // Disable console output when file logging is enabled to avoid interfering with TUI
      process.env.TERMBEAT_LOG_CONSOLE = 'false';
    }

    // Reconfigure logger to pick up environment variables
    logger.reconfigure();

    logger.info('app', 'Starting TermBeat', {
      options,
      debugEnabled: logger.isEnabled(),
      logConfig: logger.getConfig()
    });

    // Check if ffmpeg is available
    logger.debug('app', 'Checking ffmpeg availability');
    const ffmpegAvailable = await FFmpegProcessor.checkFFmpegAvailable();
    if (!ffmpegAvailable) {
      logger.error('app', 'ffmpeg not available');
      console.error('Error: ffmpeg is not available. Please install ffmpeg to use TermBeat.');
      process.exit(1);
    }
    logger.debug('app', 'ffmpeg is available');

    // Validate difficulty
	    const difficulty = options.difficulty ?? 'normal';
    logger.debug('app', 'Validating difficulty', { difficulty });
    if (!['easy', 'normal', 'hard'].includes(difficulty)) {
      logger.error('app', 'Invalid difficulty specified', { difficulty });
      console.error('Error: Invalid difficulty. Use easy, normal, or hard.');
      process.exit(1);
    }

    // Create game configuration
    const config = {
      ...DEFAULT_CONFIG,
      ...DIFFICULTY_PRESETS[difficulty],
      difficulty: difficulty as 'easy' | 'normal' | 'hard',
	      offsetMs: options.offset ?? 0
    };
    logger.debug('app', 'Created game configuration', { config });

    // Create state machine
    logger.debug('app', 'Creating state machine');
    const stateMachine = new GameStateMachine(config);

    // If audio file specified, validate it
    if (options.audioFile) {
      logger.debug('app', 'Validating specified audio file', { audioFile: options.audioFile });
      const { validateAudioFile } = await import('../chartgen/chartGenerator.js');
      const isValid = await validateAudioFile(options.audioFile);
      if (!isValid) {
        logger.error('app', 'Invalid audio file specified', { audioFile: options.audioFile });
        console.error('Error: Invalid or unsupported audio file.');
        process.exit(1);
      }
      logger.debug('app', 'Audio file validation passed');
    }

    // Check terminal size
    const minWidth = 80;
    const minHeight = 24;
    const currentSize = { width: process.stdout.columns, height: process.stdout.rows };
    logger.debug('app', 'Checking terminal size', { currentSize, minWidth, minHeight });

    if (process.stdout.columns < minWidth || process.stdout.rows < minHeight) {
      logger.error('app', 'Terminal too small', { currentSize, required: { width: minWidth, height: minHeight } });
      console.error(`Error: Terminal too small. Minimum size: ${minWidth}x${minHeight}`);
      process.exit(1);
    }

    // Render the app
    logger.info('app', 'Starting React app render', {
      hasInitialAudioFile: !!options.audioFile
    });
    const { unmount } = render(
	      React.createElement(
	        ErrorBoundary,
	        null,
	        React.createElement(App, {
	          stateMachine,
	          config,
	          initialAudioPath: options.audioFile,
	          onExit: () => {
	            logger.info('app', 'App exit requested');
	            unmount();
	            process.exit(0);
	          }
	        })
	      )
    );
    logger.debug('app', 'React app rendered successfully');

    // Handle process signals
    process.on('SIGINT', () => {
      logger.info('app', 'Received SIGINT, shutting down');
      unmount();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      logger.info('app', 'Received SIGTERM, shutting down');
      unmount();
      process.exit(0);
    });

  } catch (error) {
    logger.error('app', 'Error starting TermBeat', { error: error instanceof Error ? error.message : error }, error instanceof Error ? error : undefined);
    console.error('Error starting TermBeat:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

// Parse command line arguments
program.parse();
