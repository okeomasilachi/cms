"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  Heading,
  Input,
  VStack,
  Text,
  Alert,
  AlertIcon,
  Link,
  HStack,
} from "@chakra-ui/react";
import { signIn, signUp } from "@/lib/auth-client";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (isLogin) {
        const result = await signIn.email({
          email,
          password,
        });
        
        if (result.error) {
          setError(result.error.message || "Login failed");
        } else {
          router.push("/dashboard");
        }
      } else {
        const result = await signUp.email({
          email,
          password,
          name,
        });
        
        if (result.error) {
          setError(result.error.message || "Registration failed");
        } else {
          router.push("/dashboard");
        }
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      minH="100vh"
      display="flex"
      alignItems="center"
      justifyContent="center"
      bg="gray.50"
    >
      <Card maxW="md" w="full" mx={4}>
        <CardHeader textAlign="center">
          <Heading size="lg">ArgusCMS</Heading>
          <Text color="gray.600" mt={2}>
            {isLogin ? "Sign in to your account" : "Create a new account"}
          </Text>
        </CardHeader>
        
        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={4}>
              {error && (
                <Alert status="error">
                  <AlertIcon />
                  {error}
                </Alert>
              )}
              
              {!isLogin && (
                <Input
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              )}
              
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              
              <Button
                type="submit"
                colorScheme="blue"
                w="full"
                loading={loading}
              >
                {isLogin ? "Sign In" : "Sign Up"}
              </Button>
            </VStack>
          </form>
          
          <HStack justify="center" mt={6}>
            <Text fontSize="sm">
              {isLogin ? "Don't have an account?" : "Already have an account?"}
            </Text>
            <Link
              fontSize="sm"
              color="blue.500"
              onClick={() => setIsLogin(!isLogin)}
              cursor="pointer"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </Link>
          </HStack>
        </CardBody>
      </Card>
    </Box>
  );
}