/**
 * Ready countdown view before game starts
 */

import React from "react";
import { Box, Text, useInput, type Key } from "ink";
import { type Chart, type GameConfig, KEY_LANES } from "../game/types";
import { MESSAGES } from "../game/constants";
import path from "path";

interface ReadyViewProps {
  chart: Chart;
  countdown: number;
  config: GameConfig;
  onStart: () => void;
  onCancel: () => void;
}

export const ReadyView: React.FC<ReadyViewProps> = ({
  chart,
  countdown,
  config,
  onStart: _onStart,
  onCancel,
}) => {
  // Handle keyboard input
  useInput((input: string, key: Key) => {
    if (key.escape) {
      onCancel();
    }
  });

  const fileName = path.basename(chart.audio.path);
  const duration = Math.floor(chart.audio.lengthMs / 1000);
  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;

  return (
    <Box
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      padding={2}
    >
      <Box marginBottom={2}>
        <Text color="cyan" bold>
          🎵 TermBeat
        </Text>
      </Box>

      <Box marginBottom={1}>
        <Text bold>Now Playing: {fileName}</Text>
      </Box>

      <Box marginBottom={1}>
        <Text color="gray">
          Duration: {minutes}:{seconds.toString().padStart(2, "0")} | Notes:{" "}
          {chart.notes.length} | Difficulty: {config.difficulty}
        </Text>
      </Box>

      {chart.meta.bpmEstimate && (
        <Box marginBottom={1}>
          <Text color="gray">BPM: ~{chart.meta.bpmEstimate}</Text>
        </Box>
      )}

      <Box marginBottom={2}>
        <Text color="gray">
          Density: {chart.meta.density.toFixed(1)} notes/sec
        </Text>
      </Box>

      {/* Controls reminder */}
      <Box flexDirection="column" alignItems="center" marginBottom={2}>
        <Text color="yellow" bold>
          Controls:
        </Text>
        <Box>
          <Text color="cyan">S D F</Text>
          <Text> | </Text>
          <Text color="cyan">H J K</Text>
        </Box>
        <Text color="gray">Left Hand | Right Hand</Text>
      </Box>

      {/* Lane visualization */}
      <Box flexDirection="row" marginBottom={2}>
        {[0, 1, 2, 3, 4, 5].map((lane) => (
          <Box
            key={lane}
            marginX={1}
            flexDirection="column"
            alignItems="center"
          >
            <Text color="cyan">
              {KEY_LANES[lane as keyof typeof KEY_LANES]}
            </Text>
            <Text color="gray">│</Text>
            <Text color="gray">│</Text>
            <Text color="white">═</Text>
          </Box>
        ))}
      </Box>

      {/* Countdown */}
      <Box marginBottom={2}>
        {countdown > 0 ? (
          <Text color="yellow" bold>
            {MESSAGES.READY} {countdown}...
          </Text>
        ) : (
          <Text color="green" bold>
            GO!
          </Text>
        )}
      </Box>

      <Box>
        <Text color="gray">Press Esc to go back</Text>
      </Box>
    </Box>
  );
};
