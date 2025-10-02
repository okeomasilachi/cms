"use client";

import {
  Box,
  SimpleGrid,
  Card,
  CardBody,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  Heading,
  Text,
  VStack,
  HStack,
  Badge,
  Button,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";

interface DashboardStats {
  totalApiKeys: number;
  activeApiKeys: number;
  totalFiles: number;
  totalStorage: number;
  requestsThisMonth: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      // Mock data for now - you would fetch this from your API
      setStats({
        totalApiKeys: 3,
        activeApiKeys: 2,
        totalFiles: 12,
        totalStorage: 2.5 * 1024 * 1024 * 1024, // 2.5GB
        requestsThisMonth: 1250,
      });
    } catch (error) {
      console.error("Failed to fetch dashboard stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (loading) {
    return (
      <DashboardLayout>
        <Text>Loading dashboard...</Text>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <VStack spacing={6} align="stretch">
        <Box>
          <Heading size="lg" mb={2}>
            Dashboard
          </Heading>
          <Text color="gray.600">
            Overview of your ArgusCMS account and usage
          </Text>
        </Box>

        {/* Stats Grid */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6}>
          <Card>
            <CardBody>
              <Stat>
                <StatLabel>API Keys</StatLabel>
                <StatNumber>{stats?.activeApiKeys}</StatNumber>
                <StatHelpText>
                  <HStack>
                    <Text>{stats?.totalApiKeys} total</Text>
                    {stats && stats.activeApiKeys < stats.totalApiKeys && (
                      <Badge colorScheme="yellow" size="sm">
                        {stats.totalApiKeys - stats.activeApiKeys} inactive
                      </Badge>
                    )}
                  </HStack>
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Stat>
                <StatLabel>Files Stored</StatLabel>
                <StatNumber>{stats?.totalFiles}</StatNumber>
                <StatHelpText>
                  {stats && formatBytes(stats.totalStorage)}
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Stat>
                <StatLabel>API Requests</StatLabel>
                <StatNumber>{stats?.requestsThisMonth}</StatNumber>
                <StatHelpText>
                  <StatArrow type="increase" />
                  This month
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Stat>
                <StatLabel>Storage Used</StatLabel>
                <StatNumber>
                  {stats && formatBytes(stats.totalStorage)}
                </StatNumber>
                <StatHelpText>of 10 GB limit</StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Quick Actions */}
        <Card>
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Heading size="md">Quick Actions</Heading>
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                <Button
                  colorScheme="blue"
                  onClick={() => router.push("/dashboard/api-keys")}
                >
                  Create API Key
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push("/dashboard/files")}
                >
                  Upload Files
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push("/dashboard/settings")}
                >
                  Account Settings
                </Button>
              </SimpleGrid>
            </VStack>
          </CardBody>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Heading size="md">Recent Activity</Heading>
              <Text color="gray.600">
                No recent activity to display. Start by creating an API key or uploading files.
              </Text>
            </VStack>
          </CardBody>
        </Card>
      </VStack>
    </DashboardLayout>
  );
}