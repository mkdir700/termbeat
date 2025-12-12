/**
 * Audio file selection view
 */

import React, { useState, useEffect, useCallback } from "react";
import { Box, Text, useInput, type Key } from "ink";
import { promises as fs } from "fs";
import path from "path";
import { FILES, MESSAGES } from "../game/constants";
import { logger } from "../utils/logger";

interface SelectAudioViewProps {
  onAudioSelected: (audioPath: string) => void;
  onExit: () => void;
  error?: string;
}

interface AudioFile {
  name: string;
  path: string;
  size: number;
}

export const SelectAudioView: React.FC<SelectAudioViewProps> = ({
  onAudioSelected,
  onExit,
  error,
}) => {
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentDir, setCurrentDir] = useState(process.cwd());
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(error);

  logger.debug("ui", "SelectAudioView initialized", {
    currentDir,
    error,
    debugEnabled: logger.isEnabled(),
  });

  const loadAudioFiles = useCallback(async () => {
    logger.debug("file", "Starting to load audio files", { currentDir });
    setLoading(true);
    setErrorMessage(undefined);

    try {
      logger.debug("file", "Reading directory entries", { currentDir });
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      const files: AudioFile[] = [];
      logger.debug("file", "Found directory entries", {
        count: entries.length,
      });

      // Add parent directory option if not at root
      if (currentDir !== "/") {
        const parentPath = path.dirname(currentDir);
        logger.debug("file", "Adding parent directory option", { parentPath });
        files.push({
          name: ".. (Parent Directory)",
          path: parentPath,
          size: 0,
        });
      }

      // Add directories
      const directories = entries.filter((entry) => entry.isDirectory());
      logger.debug("file", "Processing directories", {
        count: directories.length,
      });
      for (const entry of directories) {
        const dirPath = path.join(currentDir, entry.name);
        logger.trace("file", "Adding directory", {
          name: entry.name,
          path: dirPath,
        });
        files.push({
          name: `📁 ${entry.name}/`,
          path: dirPath,
          size: 0,
        });
      }

      // Add audio files
      const audioFiles = entries.filter((entry) => entry.isFile());
      logger.debug("file", "Processing audio files", {
        count: audioFiles.length,
      });

      let audioFileCount = 0;
      for (const entry of audioFiles) {
        const ext = path.extname(entry.name).toLowerCase();
        if (
          (FILES.SUPPORTED_AUDIO_FORMATS as readonly string[]).includes(ext)
        ) {
          const filePath = path.join(currentDir, entry.name);
          logger.trace("file", "Found supported audio file", {
            name: entry.name,
            ext,
            path: filePath,
          });

          try {
            const stats = await fs.stat(filePath);
            files.push({
              name: `🎵 ${entry.name}`,
              path: filePath,
              size: stats.size,
            });
            audioFileCount++;
          } catch (statError) {
            logger.warn(
              "file",
              "Failed to stat audio file",
              { filePath },
              statError instanceof Error ? statError : undefined
            );
          }
        }
      }
      logger.debug("file", "Added audio files", { audioFileCount });

      logger.debug("file", "Setting audio files list", {
        totalFiles: files.length,
      });
      setAudioFiles(files);
      setSelectedIndex(0);
    } catch (err) {
      const errorMsg = `Failed to read directory: ${
        err instanceof Error ? err.message : "Unknown error"
      }`;
      logger.error(
        "file",
        "Failed to load audio files",
        { currentDir, error: errorMsg },
        err instanceof Error ? err : undefined
      );
      setErrorMessage(errorMsg);
    } finally {
      setLoading(false);
      logger.debug("file", "Finished loading audio files", {
        currentDir,
        loading: false,
      });
    }
  }, [currentDir]);

  // Load audio files from current directory
  useEffect(() => {
    logger.debug("file", "Directory changed, loading audio files", {
      currentDir,
    });
    void loadAudioFiles();
  }, [currentDir, loadAudioFiles]);

  // Handle keyboard input
  useInput((input: string, key: Key) => {
    if (loading) {
      logger.trace("ui", "Input ignored - still loading");
      return;
    }

    logger.trace("ui", "Processing input", {
      input,
      key: Object.keys(key).filter((k) => key[k]),
    });

    if (key.upArrow) {
      const newIndex = Math.max(0, selectedIndex - 1);
      logger.debug("ui", "Navigation up", {
        from: selectedIndex,
        to: newIndex,
      });
      setSelectedIndex(newIndex);
    } else if (key.downArrow) {
      const newIndex = Math.min(audioFiles.length - 1, selectedIndex + 1);
      logger.debug("ui", "Navigation down", {
        from: selectedIndex,
        to: newIndex,
      });
      setSelectedIndex(newIndex);
    } else if (key.return) {
      const selected = audioFiles[selectedIndex];
      logger.debug("ui", "Enter key pressed", {
        selectedIndex,
        selected: selected
          ? { name: selected.name, path: selected.path }
          : null,
      });

      if (selected) {
        if (selected.name.startsWith("📁") || selected.name.startsWith("..")) {
          // Navigate to directory
          logger.info("file", "Navigating to directory", {
            from: currentDir,
            to: selected.path,
          });
          setCurrentDir(selected.path);
        } else {
          // Select audio file
          logger.info("file", "Audio file selected", {
            fileName: selected.name,
            filePath: selected.path,
            fileSize: selected.size,
          });
          logger.debug("ui", "Calling onAudioSelected callback", {
            path: selected.path,
          });
          onAudioSelected(selected.path);
        }
      } else {
        logger.warn("ui", "No file selected when Enter pressed", {
          selectedIndex,
          audioFilesLength: audioFiles.length,
        });
      }
    } else if (key.escape) {
      logger.info("ui", "Escape key pressed - exiting file selection");
      onExit();
    }
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) {
      return "";
    }
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / 1024 ** i).toFixed(1)} ${sizes[i]}`;
  };

  if (loading) {
    return (
      <Box flexDirection="column" alignItems="center" justifyContent="center">
        <Text color="cyan">{MESSAGES.WELCOME}</Text>
        <Text>Loading audio files...</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" padding={1}>
      <Box marginBottom={1}>
        <Text color="cyan" bold>
          {MESSAGES.WELCOME}
        </Text>
      </Box>

      <Box marginBottom={1}>
        <Text>{MESSAGES.SELECT_AUDIO}</Text>
      </Box>

      <Box marginBottom={1}>
        <Text color="gray">Current directory: {currentDir}</Text>
      </Box>

      {errorMessage && (
        <Box marginBottom={1}>
          <Text color="red">Error: {errorMessage}</Text>
        </Box>
      )}

      <Box flexDirection="column" marginBottom={1}>
        {audioFiles.map((file, index) => (
          <Box key={file.path}>
            <Text color={index === selectedIndex ? "cyan" : "white"}>
              {index === selectedIndex ? "> " : "  "}
              {file.name}
              {file.size > 0 && (
                <Text color="gray"> ({formatFileSize(file.size)})</Text>
              )}
            </Text>
          </Box>
        ))}
      </Box>

      {audioFiles.length === 0 && (
        <Box>
          <Text color="yellow">No audio files found in this directory.</Text>
        </Box>
      )}

      <Box marginTop={1}>
        <Text color="gray">
          Use ↑/↓ to navigate, Enter to select, Esc to exit
        </Text>
      </Box>
    </Box>
  );
};
