"use client";

import { useState } from "react";
import {
  Box,
  Flex,
  Button,
  Text,
  VStack,
  HStack,
  Heading,
  Avatar,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  IconButton,
  useBreakpointValue,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  useDisclosure,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from "@chakra-ui/react";
import { HamburgerIcon } from "@chakra-ui/icons";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "@/lib/auth-client";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LoadingState } from "@/components/LoadingState";
import Link from "next/link";

const NAVIGATION_ITEMS = [
  { name: "Dashboard", href: "/dashboard", icon: "📊" },
  { name: "API Keys", href: "/dashboard/api-keys", icon: "🔑" },
  { name: "Files", href: "/dashboard/files", icon: "📁" },
  { name: "Trusted Domains", href: "/dashboard/domains", icon: "🌐" },
  { name: "Settings", href: "/dashboard/settings", icon: "⚙️" },
];

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { data: session, isPending, error } = useSession();
  const router = useRouter();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMobile = useBreakpointValue({ base: true, md: false });
  const [signOutLoading, setSignOutLoading] = useState(false);

  const handleSignOut = async () => {
    try {
      setSignOutLoading(true);
      await signOut();
      router.push("/login");
    } catch (error) {
      console.error("Sign out failed:", error);
      // Show error to user
    } finally {
      setSignOutLoading(false);
    }
  };

  // Loading state
  if (isPending) {
    return (
      <LoadingState 
        size="lg" 
        message="Loading your dashboard..." 
      />
    );
  }

  // Error state
  if (error) {
    return (
      <Box p={6} maxW="md" mx="auto" mt={10}>
        <Alert status="error">
          <AlertIcon />
          <Box>
            <AlertTitle>Authentication Error</AlertTitle>
            <AlertDescription>
              Unable to load your session. Please try refreshing the page or signing in again.
            </AlertDescription>
          </Box>
        </Alert>
        <Button 
          mt={4} 
          colorScheme="blue" 
          onClick={() => router.push("/login")}
        >
          Go to Sign In
        </Button>
      </Box>
    );
  }

  // Not authenticated
  if (!session) {
    router.push("/login");
    return (
      <LoadingState 
        message="Redirecting to sign in..." 
      />
    );
  }

  const SidebarContent = () => (
    <VStack gap={1} align="stretch">
      {NAVIGATION_ITEMS.map((item) => (
        <Link key={item.href} href={item.href}>
          <Button
            variant="ghost"
            justifyContent="flex-start"
            leftIcon={<Text>{item.icon}</Text>}
            w="full"
          >
            {item.name}
          </Button>
        </Link>
      ))}
    </VStack>
  );

  return (
    <ErrorBoundary>
      <Flex minH="100vh">
        {/* Desktop Sidebar */}
        {!isMobile && (
          <Box
            w="250px"
            bg="white"
            borderRight="1px"
            borderColor="gray.200"
            p={4}
          >
            <VStack gap={6} align="stretch">
              <Heading size="md" color="blue.600">
                ArgusCMS
              </Heading>
              <SidebarContent />
            </VStack>
          </Box>
        )}

        {/* Mobile Drawer */}
        <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
          <DrawerOverlay />
          <DrawerContent>
            <DrawerCloseButton />
            <DrawerHeader>
              <Heading size="md" color="blue.600">
                ArgusCMS
              </Heading>
            </DrawerHeader>
            <DrawerBody>
              <SidebarContent />
            </DrawerBody>
          </DrawerContent>
        </Drawer>

        {/* Main Content */}
        <Flex direction="column" flex={1}>
          {/* Header */}
          <Box
            bg="white"
            borderBottom="1px"
            borderColor="gray.200"
            px={6}
            py={4}
          >
            <HStack justify="space-between">
              <HStack>
                {isMobile && (
                  <IconButton
                    aria-label="Open menu"
                    icon={<HamburgerIcon />}
                    variant="ghost"
                    onClick={onOpen}
                  />
                )}
                <Text fontSize="lg" fontWeight="medium">
                  Welcome back, {session.user.name}
                </Text>
              </HStack>

              <Menu>
                <MenuButton>
                  <Avatar
                    size="sm"
                    name={session.user.name}
                    src={session.user.image}
                  />
                </MenuButton>
                <MenuList>
                  <MenuItem onClick={() => router.push("/dashboard/settings")}>
                    Settings
                  </MenuItem>
                  <MenuItem 
                    onClick={handleSignOut}
                    isDisabled={signOutLoading}
                  >
                    {signOutLoading ? "Signing out..." : "Sign Out"}
                  </MenuItem>
                </MenuList>
              </Menu>
            </HStack>
          </Box>

          {/* Page Content */}
          <Box flex={1} p={6} bg="gray.50">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </Box>
        </Flex>
      </Flex>
    </ErrorBoundary>
  );
}