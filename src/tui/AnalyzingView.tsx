/**
 * Audio analysis progress view
 */

import React, { useEffect, useState } from "react";
import { Box, Text, useInput, type Key } from "ink";
import { ChartGeneratorSync } from "../chartgen/chartGeneratorSync";
import type { Chart, GameConfig } from "../game/types";
import { logger } from "../utils/logger";
import { MESSAGES } from "../game/constants";
import path from "path";

interface AnalyzingViewProps {
  audioPath: string;
  progress: number;
  config: GameConfig;
  onComplete: (chart: Chart) => void;
  onError: (error: string) => void;
  onCancel: () => void;
}

export const AnalyzingView: React.FC<AnalyzingViewProps> = ({
  audioPath,
  progress,
  config,
  onComplete,
  onError,
  onCancel,
}) => {
  const [currentProgress, setCurrentProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Initializing...");
  const [generator] = useState(() => new ChartGeneratorSync());

  logger.debug("ui", "AnalyzingView initialized", {
    audioPath,
    progress,
    difficulty: config.difficulty,
  });

  useEffect(() => {
    logger.info("audio", "Starting analysis process", { audioPath });

    const startAnalysis = async () => {
      try {
        // Start chart generation with progress callback
        const chartOptions = {
          audioPath,
          difficulty: config.difficulty,
          seed: Math.floor(Math.random() * 1000000),
          minIntervalMs: config.minIntervalMs,
          onProgress: (progress: number, message: string) => {
            logger.debug("audio", "Analysis progress update", {
              progress,
              message,
            });
            setCurrentProgress(progress);
            setProgressMessage(message);
          },
        };

        logger.info("audio", "Starting chart generation", { chartOptions });
        const chart = await generator.generateChart(chartOptions);

        logger.info("audio", "Chart generation completed successfully", {
          noteCount: chart.notes.length,
          audioLength: chart.audio.lengthMs,
        });
        onComplete(chart);
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : "Analysis failed";
        logger.error(
          "audio",
          "Analysis failed",
          { error: errorMsg },
          error instanceof Error ? error : undefined
        );
        onError(errorMsg);
      }
    };

    void startAnalysis();

    return () => {
      logger.debug("audio", "AnalyzingView cleanup");
      // Cleanup if needed
    };
  }, [
    audioPath,
    config.difficulty,
    config.minIntervalMs,
    generator,
    onComplete,
    onError,
  ]);

  // Handle keyboard input
  useInput((_input: string, key: Key) => {
    if (key.escape) {
      logger.info("audio", "User cancelled analysis with Escape key");
      onCancel();
    }
  });

  const renderProgressBar = (progress: number, width: number = 40) => {
    const filled = Math.floor((progress / 100) * width);
    const empty = width - filled;
    return "█".repeat(filled) + "░".repeat(empty);
  };

  const fileName = path.basename(audioPath);

  return (
    <Box
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      padding={2}
    >
      <Box marginBottom={2}>
        <Text color="cyan" bold>
          {MESSAGES.ANALYZING}
        </Text>
      </Box>

      <Box marginBottom={1}>
        <Text>File: {fileName}</Text>
      </Box>

      <Box marginBottom={1}>
        <Text>Difficulty: {config.difficulty}</Text>
      </Box>

      <Box marginBottom={2}>
        <Text color="gray">{progressMessage}</Text>
      </Box>

      <Box marginBottom={1}>
        <Text color="cyan">
          [{renderProgressBar(currentProgress)}] {currentProgress.toFixed(0)}%
        </Text>
      </Box>

      <Box marginBottom={2}>
        <Text color="gray">This may take a few moments...</Text>
      </Box>

      <Box>
        <Text color="gray">Press Esc to cancel</Text>
      </Box>
    </Box>
  );
};
