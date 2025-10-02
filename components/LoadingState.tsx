"use client";

import {
  Box,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";

interface LoadingStateProps {
  size?: "sm" | "md" | "lg" | "xl";
  message?: string;
  showProgress?: boolean;
  progress?: number;
  variant?: "spinner" | "progress" | "skeleton";
}

export function LoadingState({
  size = "md",
  message = "Loading...",
  showProgress = false,
  progress = 0,
  variant = "spinner",
}: LoadingStateProps) {
  if (variant === "progress") {
    return (
      <Box w="full" p={4}>
        <VStack gap={3}>
          <Text fontSize={size} textAlign="center">
            {message}
          </Text>
          <Box w="full" bg="gray.200" borderRadius="md" h="8px">
            <Box
              bg="blue.500"
              h="full"
              borderRadius="md"
              width={`${progress}%`}
              transition="width 0.3s ease"
            />
          </Box>
          {showProgress && (
            <Text fontSize="sm" color="gray.600">
              {Math.round(progress)}%
            </Text>
          )}
        </VStack>
      </Box>
    );
  }

  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="center"
      minH="200px"
      w="full"
    >
      <VStack gap={4}>
        <Spinner
          size={size}
          color="blue.500"
        />
        <Text fontSize={size} color="gray.600" textAlign="center">
          {message}
        </Text>
      </VStack>
    </Box>
  );
}

// Higher-order component for loading states
export function withLoading<P extends object>(
  Component: React.ComponentType<P>,
  loadingProps?: Partial<LoadingStateProps>
) {
  return function LoadingWrapper(
    props: P & { isLoading?: boolean; loadingMessage?: string }
  ) {
    const { isLoading, loadingMessage, ...componentProps } = props;

    if (isLoading) {
      return (
        <LoadingState
          {...loadingProps}
          message={loadingMessage || loadingProps?.message}
        />
      );
    }

    return <Component {...(componentProps as P)} />;
  };
}