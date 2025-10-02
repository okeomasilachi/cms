"use client";

import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  Text,
  VStack,
  HStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Checkbox,
  CheckboxGroup,
  SimpleGrid,
  Code,
} from "@chakra-ui/react";
import { DeleteIcon, CopyIcon } from "@chakra-ui/icons";
import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  isActive: boolean;
  lastUsedAt: string | null;
  requestCount: number;
  rateLimit: number;
  createdAt: string;
  key?: string; // Only available on creation
}

export default function ApiKeysPage() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteKeyId, setDeleteKeyId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<ApiKey | null>(null);
  const toast = useToast();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();
  const { isOpen: isKeyModalOpen, onOpen: onKeyModalOpen, onClose: onKeyModalClose } = useDisclosure();
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Create form state
  const [createForm, setCreateForm] = useState({
    name: '',
    scopes: ['files:read', 'files:write'],
    rateLimit: 300,
  });

  useEffect(() => {
    fetchApiKeys();
  }, []);

  const fetchApiKeys = async () => {
    try {
      const response = await fetch('/api/apikeys');
      if (response.ok) {
        const data = await response.json();
        setApiKeys(data.apiKeys);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch API keys",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateKey = async () => {
    try {
      const response = await fetch('/api/apikeys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(createForm),
      });

      if (response.ok) {
        const data = await response.json();
        setNewKey(data.apiKey);
        setApiKeys(prev => [data.apiKey, ...prev]);
        onCreateClose();
        onKeyModalOpen();
        setCreateForm({ name: '', scopes: ['files:read', 'files:write'], rateLimit: 300 });
        toast({
          title: "Success",
          description: "API key created successfully",
          status: "success",
          duration: 5000,
          isClosable: true,
        });
      } else {
        const error = await response.json();
        throw new Error(error.error);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create API key",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const handleDeleteKey = async () => {
    if (!deleteKeyId) return;

    try {
      const response = await fetch(`/api/apikeys/${deleteKeyId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setApiKeys(prev => prev.filter(key => key.id !== deleteKeyId));
        toast({
          title: "Success",
          description: "API key deleted successfully",
          status: "success",
          duration: 5000,
          isClosable: true,
        });
      } else {
        throw new Error('Failed to delete API key');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete API key",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setDeleteKeyId(null);
      onDeleteClose();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "API key copied to clipboard",
      status: "success",
      duration: 2000,
      isClosable: true,
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <DashboardLayout>
        <Text>Loading API keys...</Text>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <VStack spacing={6} align="stretch">
        <HStack justify="space-between">
          <Box>
            <Heading size="lg" mb={2}>
              API Keys
            </Heading>
            <Text color="gray.600">
              Manage your API keys for programmatic access
            </Text>
          </Box>
          <Button colorScheme="blue" onClick={onCreateOpen}>
            Create API Key
          </Button>
        </HStack>

        <Card>
          <CardBody>
            {apiKeys.length === 0 ? (
              <VStack spacing={4} py={8}>
                <Text color="gray.600">No API keys found</Text>
                <Button colorScheme="blue" onClick={onCreateOpen}>
                  Create your first API key
                </Button>
              </VStack>
            ) : (
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>Name</Th>
                    <Th>Prefix</Th>
                    <Th>Scopes</Th>
                    <Th>Status</Th>
                    <Th>Requests</Th>
                    <Th>Last Used</Th>
                    <Th>Created</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {apiKeys.map((key) => (
                    <Tr key={key.id}>
                      <Td fontWeight="medium">{key.name}</Td>
                      <Td>
                        <Code>{key.prefix}...</Code>
                      </Td>
                      <Td>
                        <HStack>
                          {key.scopes.map((scope) => (
                            <Badge key={scope} size="sm">
                              {scope}
                            </Badge>
                          ))}
                        </HStack>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={key.isActive ? "green" : "red"}
                        >
                          {key.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>{key.requestCount.toLocaleString()}</Td>
                      <Td>
                        {key.lastUsedAt
                          ? formatDate(key.lastUsedAt)
                          : "Never"}
                      </Td>
                      <Td>{formatDate(key.createdAt)}</Td>
                      <Td>
                        <IconButton
                          aria-label="Delete API key"
                          icon={<DeleteIcon />}
                          size="sm"
                          colorScheme="red"
                          variant="ghost"
                          onClick={() => {
                            setDeleteKeyId(key.id);
                            onDeleteOpen();
                          }}
                        />
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardBody>
        </Card>

        {/* Create API Key Modal */}
        <Modal isOpen={isCreateOpen} onClose={onCreateClose}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Create API Key</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Name</FormLabel>
                  <Input
                    value={createForm.name}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, name: e.target.value })
                    }
                    placeholder="e.g., My App API Key"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Scopes</FormLabel>
                  <CheckboxGroup
                    value={createForm.scopes}
                    onChange={(values) =>
                      setCreateForm({ ...createForm, scopes: values as string[] })
                    }
                  >
                    <SimpleGrid columns={1} spacing={2}>
                      <Checkbox value="files:read">files:read - Read files</Checkbox>
                      <Checkbox value="files:write">files:write - Upload/modify files</Checkbox>
                      <Checkbox value="keys:manage">keys:manage - Manage API keys</Checkbox>
                    </SimpleGrid>
                  </CheckboxGroup>
                </FormControl>

                <FormControl>
                  <FormLabel>Rate Limit (requests per minute)</FormLabel>
                  <Input
                    type="number"
                    value={createForm.rateLimit}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, rateLimit: parseInt(e.target.value) })
                    }
                    min={1}
                    max={1000}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onCreateClose}>
                Cancel
              </Button>
              <Button colorScheme="blue" onClick={handleCreateKey}>
                Create
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* New API Key Display Modal */}
        <Modal isOpen={isKeyModalOpen} onClose={onKeyModalClose} closeOnOverlayClick={false}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>API Key Created</ModalHeader>
            <ModalBody>
              <VStack spacing={4} align="stretch">
                <Text>
                  Your API key has been created successfully. Please copy it now as it won't be shown again.
                </Text>
                <Box p={4} bg="gray.50" borderRadius="md">
                  <HStack justify="space-between">
                    <Code wordBreak="break-all">{newKey?.key}</Code>
                    <IconButton
                      aria-label="Copy API key"
                      icon={<CopyIcon />}
                      size="sm"
                      onClick={() => copyToClipboard(newKey?.key || '')}
                    />
                  </HStack>
                </Box>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button colorScheme="blue" onClick={onKeyModalClose}>
                I've saved the key
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          isOpen={isDeleteOpen}
          leastDestructiveRef={cancelRef}
          onClose={onDeleteClose}
        >
          <AlertDialogOverlay>
            <AlertDialogContent>
              <AlertDialogHeader fontSize="lg" fontWeight="bold">
                Delete API Key
              </AlertDialogHeader>

              <AlertDialogBody>
                Are you sure? This action cannot be undone.
              </AlertDialogBody>

              <AlertDialogFooter>
                <Button ref={cancelRef} onClick={onDeleteClose}>
                  Cancel
                </Button>
                <Button colorScheme="red" onClick={handleDeleteKey} ml={3}>
                  Delete
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialogOverlay>
        </AlertDialog>
      </VStack>
    </DashboardLayout>
  );
}