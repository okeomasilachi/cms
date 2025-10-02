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
  Textarea,
  Switch,
  FormHelperText,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { DeleteIcon, ExternalLinkIcon } from "@chakra-ui/icons";
import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";

interface UserDomain {
  id: string;
  domain: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function DomainsPage() {
  const [domains, setDomains] = useState<UserDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteDomainId, setDeleteDomainId] = useState<string | null>(null);
  const toast = useToast();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Form state
  const [createForm, setCreateForm] = useState({
    domain: '',
    description: '',
  });
  
  const [editForm, setEditForm] = useState({
    id: '',
    description: '',
    isActive: true,
  });

  useEffect(() => {
    fetchDomains();
  }, []);

  const fetchDomains = async () => {
    try {
      const response = await fetch('/api/domains');
      if (response.ok) {
        const data = await response.json();
        setDomains(data.domains);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch domains",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDomain = async () => {
    try {
      const response = await fetch('/api/domains', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(createForm),
      });

      if (response.ok) {
        const data = await response.json();
        setDomains(prev => [data.domain, ...prev]);
        onCreateClose();
        setCreateForm({ domain: '', description: '' });
        toast({
          title: "Success",
          description: "Domain added successfully",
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
        description: error instanceof Error ? error.message : "Failed to add domain",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const handleEditDomain = async () => {
    try {
      const response = await fetch(`/api/domains/${editForm.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: editForm.description,
          isActive: editForm.isActive,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setDomains(prev => prev.map(d => d.id === editForm.id ? data.domain : d));
        onEditClose();
        toast({
          title: "Success",
          description: "Domain updated successfully",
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
        description: error instanceof Error ? error.message : "Failed to update domain",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const handleDeleteDomain = async () => {
    if (!deleteDomainId) return;

    try {
      const response = await fetch(`/api/domains/${deleteDomainId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setDomains(prev => prev.filter(domain => domain.id !== deleteDomainId));
        toast({
          title: "Success",
          description: "Domain deleted successfully",
          status: "success",
          duration: 5000,
          isClosable: true,
        });
      } else {
        throw new Error('Failed to delete domain');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete domain",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setDeleteDomainId(null);
      onDeleteClose();
    }
  };

  const openEditModal = (domain: UserDomain) => {
    setEditForm({
      id: domain.id,
      description: domain.description || '',
      isActive: domain.isActive,
    });
    onEditOpen();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <DashboardLayout>
        <Text>Loading domains...</Text>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <VStack spacing={6} align="stretch">
        <HStack justify="space-between">
          <Box>
            <Heading size="lg" mb={2}>
              Trusted Domains
            </Heading>
            <Text color="gray.600">
              Manage domains that can access your CMS system via authentication
            </Text>
          </Box>
          <Button colorScheme="blue" onClick={onCreateOpen}>
            Add Domain
          </Button>
        </HStack>

        <Alert status="info">
          <AlertIcon />
          <Box>
            <Text fontWeight="bold">Important:</Text>
            <Text fontSize="sm">
              Only requests from these domains will be allowed to authenticate with your CMS. 
              Make sure to add all domains where your applications are hosted.
            </Text>
          </Box>
        </Alert>

        <Card>
          <CardBody>
            {domains.length === 0 ? (
              <VStack spacing={4} py={8}>
                <Text color="gray.600">No trusted domains configured</Text>
                <Text fontSize="sm" color="gray.500" textAlign="center">
                  Add domains to allow authentication from your applications.
                  The default domain from your environment settings is always allowed.
                </Text>
                <Button colorScheme="blue" onClick={onCreateOpen}>
                  Add your first domain
                </Button>
              </VStack>
            ) : (
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>Domain</Th>
                    <Th>Description</Th>
                    <Th>Status</Th>
                    <Th>Added</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {domains.map((domain) => (
                    <Tr key={domain.id}>
                      <Td>
                        <HStack>
                          <Text fontFamily="mono">{domain.domain}</Text>
                          <IconButton
                            aria-label="Open domain"
                            icon={<ExternalLinkIcon />}
                            size="xs"
                            variant="ghost"
                            onClick={() => window.open(domain.domain, '_blank')}
                          />
                        </HStack>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600">
                          {domain.description || 'No description'}
                        </Text>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={domain.isActive ? "green" : "red"}
                        >
                          {domain.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>{formatDate(domain.createdAt)}</Td>
                      <Td>
                        <HStack>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(domain)}
                          >
                            Edit
                          </Button>
                          <IconButton
                            aria-label="Delete domain"
                            icon={<DeleteIcon />}
                            size="sm"
                            colorScheme="red"
                            variant="ghost"
                            onClick={() => {
                              setDeleteDomainId(domain.id);
                              onDeleteOpen();
                            }}
                          />
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardBody>
        </Card>

        {/* Create Domain Modal */}
        <Modal isOpen={isCreateOpen} onClose={onCreateClose}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Add Trusted Domain</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Domain URL</FormLabel>
                  <Input
                    value={createForm.domain}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, domain: e.target.value })
                    }
                    placeholder="https://myapp.com"
                  />
                  <FormHelperText>
                    Include the full URL with protocol (http:// or https://)
                  </FormHelperText>
                </FormControl>

                <FormControl>
                  <FormLabel>Description</FormLabel>
                  <Textarea
                    value={createForm.description}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, description: e.target.value })
                    }
                    placeholder="e.g., Production website, Staging environment..."
                    rows={3}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onCreateClose}>
                Cancel
              </Button>
              <Button 
                colorScheme="blue" 
                onClick={handleCreateDomain}
                isDisabled={!createForm.domain}
              >
                Add Domain
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Edit Domain Modal */}
        <Modal isOpen={isEditOpen} onClose={onEditClose}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Edit Domain</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <FormControl>
                  <FormLabel>Description</FormLabel>
                  <Textarea
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    placeholder="e.g., Production website, Staging environment..."
                    rows={3}
                  />
                </FormControl>

                <FormControl display="flex" alignItems="center">
                  <FormLabel htmlFor="domain-active" mb="0">
                    Active
                  </FormLabel>
                  <Switch
                    id="domain-active"
                    isChecked={editForm.isActive}
                    onChange={(e) =>
                      setEditForm({ ...editForm, isActive: e.target.checked })
                    }
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onEditClose}>
                Cancel
              </Button>
              <Button colorScheme="blue" onClick={handleEditDomain}>
                Save Changes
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
                Delete Trusted Domain
              </AlertDialogHeader>

              <AlertDialogBody>
                Are you sure? Applications using this domain will no longer be able to authenticate.
                This action cannot be undone.
              </AlertDialogBody>

              <AlertDialogFooter>
                <Button ref={cancelRef} onClick={onDeleteClose}>
                  Cancel
                </Button>
                <Button colorScheme="red" onClick={handleDeleteDomain} ml={3}>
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