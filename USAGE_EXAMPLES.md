# ArgusCMS Usage Examples

This document provides comprehensive examples of how to use ArgusCMS APIs and integrate them into your applications.

## Table of Contents

1. [Getting Started](#getting-started)
2. [JavaScript/TypeScript Examples](#javascripttypescript-examples)
3. [Python Examples](#python-examples)
4. [cURL Examples](#curl-examples)
5. [React Integration](#react-integration)
6. [Node.js Server Integration](#nodejs-server-integration)
7. [Error Handling](#error-handling)
8. [Best Practices](#best-practices)

## Getting Started

Before using the API, you need:

1. An ArgusCMS account
2. An API key with appropriate scopes
3. Your API base URL

### Creating an API Key

1. Log into your ArgusCMS dashboard
2. Go to "API Keys" section
3. Click "Create API Key"
4. Choose scopes: `files:read`, `files:write`, `keys:manage`
5. Copy the generated key (shown only once!)

## JavaScript/TypeScript Examples

### Basic Client Class

```typescript
// argus-client.ts
interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  details?: any;
}

class ArgusCMSClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.apiKey = apiKey;
  }

  private async request<T = any>(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          'x-api-key': this.apiKey,
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        return { error: data.error || 'Request failed', details: data.details };
      }

      return { data };
    } catch (error) {
      return { error: 'Network error', details: error };
    }
  }

  // API Key Methods
  async listApiKeys() {
    return this.request('/api/apikeys');
  }

  async createApiKey(params: {
    name: string;
    scopes?: string[];
    rateLimit?: number;
    expiresAt?: string;
  }) {
    return this.request('/api/apikeys', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async deleteApiKey(id: string) {
    return this.request(`/api/apikeys/${id}`, {
      method: 'DELETE',
    });
  }

  // File Methods
  async uploadFile(file: File, isPublic = false): Promise<ApiResponse<{ fileId: string }>> {
    // Step 1: Get signed upload URL
    const uploadUrlResponse = await this.request('/api/files', {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type,
        size: file.size,
        isPublic,
      }),
    });

    if (uploadUrlResponse.error) {
      return uploadUrlResponse;
    }

    const { uploadUrl, fileId } = uploadUrlResponse.data;

    // Step 2: Upload file to signed URL
    try {
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      if (!uploadResponse.ok) {
        return { error: 'File upload failed' };
      }

      return { data: { fileId } };
    } catch (error) {
      return { error: 'Upload error', details: error };
    }
  }

  async listFiles(params: {
    page?: number;
    limit?: number;
    search?: string;
    isPublic?: boolean;
  } = {}) {
    const searchParams = new URLSearchParams();
    
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.search) searchParams.set('search', params.search);
    if (params.isPublic !== undefined) searchParams.set('public', params.isPublic.toString());

    const query = searchParams.toString();
    return this.request(`/api/files${query ? `?${query}` : ''}`);
  }

  async getFile(id: string) {
    return this.request(`/api/files/${id}`);
  }

  async updateFile(id: string, updates: {
    filename?: string;
    isPublic?: boolean;
    metadata?: Record<string, any>;
  }) {
    return this.request(`/api/files/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deleteFile(id: string) {
    return this.request(`/api/files/${id}`, {
      method: 'DELETE',
    });
  }

  // Domain Methods
  async listDomains() {
    return this.request('/api/domains');
  }

  async addDomain(domain: string, description?: string) {
    return this.request('/api/domains', {
      method: 'POST',
      body: JSON.stringify({ domain, description }),
    });
  }

  async updateDomain(id: string, updates: {
    description?: string;
    isActive?: boolean;
  }) {
    return this.request(`/api/domains/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async deleteDomain(id: string) {
    return this.request(`/api/domains/${id}`, {
      method: 'DELETE',
    });
  }
}

export default ArgusCMSClient;
```

### Usage Examples

```typescript
// Initialize client
const client = new ArgusCMSClient('https://your-domain.com', 'your-api-key');

// Upload a file
async function uploadDocument() {
  const fileInput = document.querySelector('#file-input') as HTMLInputElement;
  const file = fileInput.files?.[0];
  
  if (!file) return;

  console.log('Uploading file...');
  const result = await client.uploadFile(file, false);
  
  if (result.error) {
    console.error('Upload failed:', result.error);
  } else {
    console.log('File uploaded:', result.data?.fileId);
  }
}

// List files with search
async function searchFiles(query: string) {
  const result = await client.listFiles({
    search: query,
    limit: 20,
    page: 1
  });

  if (result.error) {
    console.error('Search failed:', result.error);
    return;
  }

  const { files, pagination } = result.data;
  console.log(`Found ${pagination.total} files:`);
  files.forEach((file: any) => {
    console.log(`- ${file.filename} (${file.size} bytes)`);
  });
}

// Create a new API key
async function createBackupKey() {
  const result = await client.createApiKey({
    name: 'Backup Scripts',
    scopes: ['files:read'],
    rateLimit: 60 // 60 requests per minute
  });

  if (result.error) {
    console.error('Failed to create API key:', result.error);
  } else {
    console.log('New API key created:', result.data.apiKey.key);
    console.log('Save this key securely - it won\'t be shown again!');
  }
}

// Add a trusted domain
async function addTrustedDomain() {
  const result = await client.addDomain(
    'https://myapp.com', 
    'Production website'
  );

  if (result.error) {
    console.error('Failed to add domain:', result.error);
  } else {
    console.log('Domain added:', result.data.domain.domain);
  }
}

// List all trusted domains
async function listTrustedDomains() {
  const result = await client.listDomains();

  if (result.error) {
    console.error('Failed to list domains:', result.error);
    return;
  }

  const { domains } = result.data;
  console.log(`Found ${domains.length} trusted domains:`);
  domains.forEach((domain: any) => {
    console.log(`- ${domain.domain} (${domain.isActive ? 'Active' : 'Inactive'})`);
    if (domain.description) {
      console.log(`  Description: ${domain.description}`);
    }
  });
}
```

## Python Examples

### Basic Client Class

```python
# argus_client.py
import requests
import os
from typing import Optional, Dict, Any, List
import mimetypes

class ArgusCMSClient:
    def __init__(self, base_url: str, api_key: str):
        self.base_url = base_url.rstrip('/')
        self.api_key = api_key
        self.session = requests.Session()
        self.session.headers.update({
            'x-api-key': api_key,
            'Content-Type': 'application/json'
        })

    def _request(self, method: str, endpoint: str, **kwargs) -> Dict[str, Any]:
        """Make HTTP request with error handling"""
        try:
            response = self.session.request(
                method, 
                f"{self.base_url}{endpoint}", 
                **kwargs
            )
            
            data = response.json()
            
            if not response.ok:
                return {
                    'success': False, 
                    'error': data.get('error', 'Request failed'),
                    'details': data.get('details')
                }
            
            return {'success': True, 'data': data}
            
        except requests.exceptions.RequestException as e:
            return {'success': False, 'error': 'Network error', 'details': str(e)}
        except ValueError as e:
            return {'success': False, 'error': 'Invalid JSON response', 'details': str(e)}

    # API Key Methods
    def list_api_keys(self) -> Dict[str, Any]:
        return self._request('GET', '/api/apikeys')

    def create_api_key(
        self, 
        name: str, 
        scopes: Optional[List[str]] = None, 
        rate_limit: int = 300,
        expires_at: Optional[str] = None
    ) -> Dict[str, Any]:
        data = {
            'name': name,
            'scopes': scopes or ['files:read', 'files:write'],
            'rateLimit': rate_limit
        }
        if expires_at:
            data['expiresAt'] = expires_at
            
        return self._request('POST', '/api/apikeys', json=data)

    def delete_api_key(self, key_id: str) -> Dict[str, Any]:
        return self._request('DELETE', f'/api/apikeys/{key_id}')

    # File Methods
    def upload_file(
        self, 
        file_path: str, 
        is_public: bool = False,
        custom_filename: Optional[str] = None
    ) -> Dict[str, Any]:
        """Upload a file to ArgusCMS"""
        if not os.path.exists(file_path):
            return {'success': False, 'error': 'File not found'}

        filename = custom_filename or os.path.basename(file_path)
        file_size = os.path.getsize(file_path)
        content_type, _ = mimetypes.guess_type(file_path)
        content_type = content_type or 'application/octet-stream'

        # Step 1: Get signed upload URL
        upload_response = self._request('POST', '/api/files', json={
            'filename': filename,
            'contentType': content_type,
            'size': file_size,
            'isPublic': is_public
        })

        if not upload_response['success']:
            return upload_response

        upload_url = upload_response['data']['uploadUrl']
        file_id = upload_response['data']['fileId']

        # Step 2: Upload file
        try:
            with open(file_path, 'rb') as f:
                response = requests.put(
                    upload_url,
                    data=f,
                    headers={'Content-Type': content_type}
                )
                
            if response.ok:
                return {'success': True, 'data': {'fileId': file_id}}
            else:
                return {'success': False, 'error': 'Upload failed'}
                
        except Exception as e:
            return {'success': False, 'error': 'Upload error', 'details': str(e)}

    def list_files(
        self, 
        page: int = 1, 
        limit: int = 20, 
        search: Optional[str] = None,
        is_public: Optional[bool] = None
    ) -> Dict[str, Any]:
        params = {'page': page, 'limit': limit}
        if search:
            params['search'] = search
        if is_public is not None:
            params['public'] = str(is_public).lower()

        return self._request('GET', '/api/files', params=params)

    def get_file(self, file_id: str) -> Dict[str, Any]:
        return self._request('GET', f'/api/files/{file_id}')

    def update_file(
        self, 
        file_id: str, 
        filename: Optional[str] = None,
        is_public: Optional[bool] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        updates = {}
        if filename:
            updates['filename'] = filename
        if is_public is not None:
            updates['isPublic'] = is_public
        if metadata:
            updates['metadata'] = metadata

        return self._request('PATCH', f'/api/files/{file_id}', json=updates)

    def delete_file(self, file_id: str) -> Dict[str, Any]:
        return self._request('DELETE', f'/api/files/{file_id}')

    # Domain Methods
    def list_domains(self) -> Dict[str, Any]:
        return self._request('GET', '/api/domains')

    def add_domain(self, domain: str, description: Optional[str] = None) -> Dict[str, Any]:
        data = {'domain': domain}
        if description:
            data['description'] = description
        return self._request('POST', '/api/domains', json=data)

    def update_domain(
        self, 
        domain_id: str, 
        description: Optional[str] = None,
        is_active: Optional[bool] = None
    ) -> Dict[str, Any]:
        updates = {}
        if description is not None:
            updates['description'] = description
        if is_active is not None:
            updates['isActive'] = is_active
        return self._request('PATCH', f'/api/domains/{domain_id}', json=updates)

    def delete_domain(self, domain_id: str) -> Dict[str, Any]:
        return self._request('DELETE', f'/api/domains/{domain_id}')

    def download_file(self, file_id: str, save_path: str) -> Dict[str, Any]:
        """Download a file and save it locally"""
        # Get file info and download URL
        file_response = self.get_file(file_id)
        if not file_response['success']:
            return file_response

        download_url = file_response['data']['file']['downloadUrl']
        
        try:
            response = requests.get(download_url, stream=True)
            response.raise_for_status()
            
            with open(save_path, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)
                    
            return {'success': True, 'data': {'saved_to': save_path}}
            
        except Exception as e:
            return {'success': False, 'error': 'Download failed', 'details': str(e)}
```

### Usage Examples

```python
# Initialize client
client = ArgusCMSClient('https://your-domain.com', 'your-api-key')

# Upload multiple files
def upload_directory(directory_path: str, is_public: bool = False):
    """Upload all files in a directory"""
    if not os.path.isdir(directory_path):
        print(f"Directory not found: {directory_path}")
        return

    for filename in os.listdir(directory_path):
        file_path = os.path.join(directory_path, filename)
        
        if os.path.isfile(file_path):
            print(f"Uploading {filename}...")
            
            result = client.upload_file(file_path, is_public)
            
            if result['success']:
                print(f"✓ Uploaded: {result['data']['fileId']}")
            else:
                print(f"✗ Failed: {result['error']}")

# Search and download files
def backup_files_by_type(file_extension: str, backup_dir: str):
    """Download all files with specific extension"""
    os.makedirs(backup_dir, exist_ok=True)
    
    # Search for files
    result = client.list_files(search=f".{file_extension}", limit=100)
    
    if not result['success']:
        print(f"Search failed: {result['error']}")
        return

    files = result['data']['files']
    print(f"Found {len(files)} .{file_extension} files")

    for file_info in files:
        file_id = file_info['id']
        filename = file_info['filename']
        save_path = os.path.join(backup_dir, filename)
        
        print(f"Downloading {filename}...")
        download_result = client.download_file(file_id, save_path)
        
        if download_result['success']:
            print(f"✓ Saved to {save_path}")
        else:
            print(f"✗ Download failed: {download_result['error']}")

# File management utilities
def organize_files_by_date():
    """Add date-based metadata to files"""
    result = client.list_files(limit=50)
    
    if not result['success']:
        print(f"Failed to list files: {result['error']}")
        return

    for file_info in result['data']['files']:
        file_id = file_info['id']
        created_date = file_info['createdAt'][:10]  # YYYY-MM-DD
        
        # Add metadata
        update_result = client.update_file(
            file_id,
            metadata={
                'upload_date': created_date,
                'organized': True,
                'category': 'auto-categorized'
            }
        )
        
        if update_result['success']:
            print(f"✓ Updated metadata for {file_info['filename']}")
        else:
            print(f"✗ Failed to update {file_info['filename']}")

# Usage examples
if __name__ == "__main__":
    # Upload a single file
    result = client.upload_file('/path/to/document.pdf', is_public=True)
    if result['success']:
        print(f"File uploaded: {result['data']['fileId']}")
    
    # Upload directory
    upload_directory('/path/to/photos', is_public=False)
    
    # Backup PDF files
    backup_files_by_type('pdf', './pdf_backup')
    
    # Organize files
    organize_files_by_date()
    
    # Manage trusted domains
    # Add a domain
    domain_result = client.add_domain('https://myapp.com', 'Production website')
    if domain_result['success']:
        print(f"Domain added: {domain_result['data']['domain']['domain']}")
    
    # List domains
    domains_result = client.list_domains()
    if domains_result['success']:
        for domain in domains_result['data']['domains']:
            print(f"Domain: {domain['domain']} ({'Active' if domain['isActive'] else 'Inactive'})")
```

## cURL Examples

### Authentication and Basic Operations

```bash
# Set your API key and base URL
API_KEY="your-api-key-here"
BASE_URL="https://your-domain.com"

# List API keys
curl -X GET "$BASE_URL/api/apikeys" \
  -H "x-api-key: $API_KEY"

# Create a new API key
curl -X POST "$BASE_URL/api/apikeys" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CLI Tool",
    "scopes": ["files:read", "files:write"],
    "rateLimit": 300
  }'

# Update API key
curl -X PATCH "$BASE_URL/api/apikeys/clx1234567890abcdef" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated CLI Tool",
    "rateLimit": 500
  }'
```

### File Operations

```bash
# Get signed upload URL
UPLOAD_RESPONSE=$(curl -s -X POST "$BASE_URL/api/files" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "report.pdf",
    "contentType": "application/pdf",
    "size": 1048576,
    "isPublic": false
  }')

# Extract upload URL and file ID
UPLOAD_URL=$(echo $UPLOAD_RESPONSE | jq -r '.uploadUrl')
FILE_ID=$(echo $UPLOAD_RESPONSE | jq -r '.fileId')

echo "Upload URL: $UPLOAD_URL"
echo "File ID: $FILE_ID"

# Upload the actual file
curl -X PUT "$UPLOAD_URL" \
  -H "Content-Type: application/pdf" \
  --data-binary @report.pdf

# List files with pagination
curl -X GET "$BASE_URL/api/files?page=1&limit=10&search=report" \
  -H "x-api-key: $API_KEY"

# Get file details
curl -X GET "$BASE_URL/api/files/$FILE_ID" \
  -H "x-api-key: $API_KEY"

# Update file metadata
curl -X PATCH "$BASE_URL/api/files/$FILE_ID" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "quarterly-report.pdf",
    "isPublic": true,
    "metadata": {
      "category": "reports",
      "quarter": "Q1-2024",
      "tags": ["financial", "important"]
    }
  }'

# Delete file
curl -X DELETE "$BASE_URL/api/files/$FILE_ID" \
  -H "x-api-key: $API_KEY"
```

### Domain Management

```bash
# List trusted domains
curl -X GET "$BASE_URL/api/domains" \
  -H "x-api-key: $API_KEY"

# Add a new trusted domain
curl -X POST "$BASE_URL/api/domains" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "domain": "https://myapp.com",
    "description": "Production website"
  }'

# Update domain
DOMAIN_ID="clx1234567890abcdef"
curl -X PATCH "$BASE_URL/api/domains/$DOMAIN_ID" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Updated production website",
    "isActive": true
  }'

# Delete domain
curl -X DELETE "$BASE_URL/api/domains/$DOMAIN_ID" \
  -H "x-api-key: $API_KEY"
```

### Batch Operations Script

```bash
#!/bin/bash

# Batch upload script
API_KEY="your-api-key-here"
BASE_URL="https://your-domain.com"
UPLOAD_DIR="./files-to-upload"

# Function to upload a single file
upload_file() {
    local file_path="$1"
    local filename=$(basename "$file_path")
    local file_size=$(stat -f%z "$file_path" 2>/dev/null || stat -c%s "$file_path")
    local content_type=$(file --mime-type -b "$file_path")
    
    echo "Uploading $filename ($file_size bytes)..."
    
    # Get upload URL
    upload_response=$(curl -s -X POST "$BASE_URL/api/files" \
        -H "x-api-key: $API_KEY" \
        -H "Content-Type: application/json" \
        -d "{
            \"filename\": \"$filename\",
            \"contentType\": \"$content_type\",
            \"size\": $file_size,
            \"isPublic\": false
        }")
    
    # Check for errors
    if echo "$upload_response" | jq -e '.error' > /dev/null; then
        echo "Error getting upload URL: $(echo "$upload_response" | jq -r '.error')"
        return 1
    fi
    
    upload_url=$(echo "$upload_response" | jq -r '.uploadUrl')
    file_id=$(echo "$upload_response" | jq -r '.fileId')
    
    # Upload file
    if curl -s -X PUT "$upload_url" \
        -H "Content-Type: $content_type" \
        --data-binary "@$file_path" > /dev/null; then
        echo "✓ Uploaded successfully: $file_id"
    else
        echo "✗ Upload failed"
        return 1
    fi
}

# Upload all files in directory
if [ -d "$UPLOAD_DIR" ]; then
    for file in "$UPLOAD_DIR"/*; do
        if [ -f "$file" ]; then
            upload_file "$file"
        fi
    done
else
    echo "Upload directory not found: $UPLOAD_DIR"
fi
```

## React Integration

### File Upload Component

```tsx
// FileUploader.tsx
import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import ArgusCMSClient from './argus-client';

interface FileUploaderProps {
  apiKey: string;
  baseUrl: string;
  onUploadComplete?: (fileId: string) => void;
  onUploadError?: (error: string) => void;
}

interface UploadProgress {
  [key: string]: {
    name: string;
    progress: number;
    status: 'uploading' | 'completed' | 'error';
    fileId?: string;
    error?: string;
  };
}

const FileUploader: React.FC<FileUploaderProps> = ({
  apiKey,
  baseUrl,
  onUploadComplete,
  onUploadError
}) => {
  const [uploads, setUploads] = useState<UploadProgress>({});
  const client = new ArgusCMSClient(baseUrl, apiKey);

  const updateUploadProgress = (
    fileKey: string, 
    update: Partial<UploadProgress[string]>
  ) => {
    setUploads(prev => ({
      ...prev,
      [fileKey]: { ...prev[fileKey], ...update }
    }));
  };

  const uploadFile = async (file: File) => {
    const fileKey = `${file.name}-${Date.now()}`;
    
    updateUploadProgress(fileKey, {
      name: file.name,
      progress: 0,
      status: 'uploading'
    });

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setUploads(prev => {
          const current = prev[fileKey];
          if (current && current.progress < 90) {
            return {
              ...prev,
              [fileKey]: { ...current, progress: current.progress + 10 }
            };
          }
          return prev;
        });
      }, 100);

      const result = await client.uploadFile(file, false);
      clearInterval(progressInterval);

      if (result.error) {
        updateUploadProgress(fileKey, {
          status: 'error',
          error: result.error,
          progress: 0
        });
        onUploadError?.(result.error);
      } else {
        updateUploadProgress(fileKey, {
          status: 'completed',
          progress: 100,
          fileId: result.data?.fileId
        });
        onUploadComplete?.(result.data?.fileId || '');
      }
    } catch (error) {
      updateUploadProgress(fileKey, {
        status: 'error',
        error: 'Upload failed',
        progress: 0
      });
      onUploadError?.('Upload failed');
    }
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    acceptedFiles.forEach(uploadFile);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    maxSize: 5 * 1024 * 1024 * 1024 // 5GB
  });

  return (
    <div className="file-uploader">
      <div
        {...getRootProps()}
        className={`dropzone ${isDragActive ? 'active' : ''}`}
        style={{
          border: '2px dashed #ccc',
          borderRadius: '8px',
          padding: '40px',
          textAlign: 'center',
          cursor: 'pointer',
          backgroundColor: isDragActive ? '#f0f8ff' : '#fafafa'
        }}
      >
        <input {...getInputProps()} />
        {isDragActive ? (
          <p>Drop the files here...</p>
        ) : (
          <p>Drag & drop files here, or click to select files</p>
        )}
      </div>

      {Object.entries(uploads).length > 0 && (
        <div className="upload-progress" style={{ marginTop: '20px' }}>
          <h4>Uploads</h4>
          {Object.entries(uploads).map(([key, upload]) => (
            <div key={key} style={{ marginBottom: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{upload.name}</span>
                <span>
                  {upload.status === 'completed' && '✓'}
                  {upload.status === 'error' && '✗'}
                  {upload.status === 'uploading' && `${upload.progress}%`}
                </span>
              </div>
              {upload.status === 'uploading' && (
                <div style={{ 
                  width: '100%', 
                  backgroundColor: '#e0e0e0', 
                  borderRadius: '4px',
                  height: '6px'
                }}>
                  <div style={{
                    width: `${upload.progress}%`,
                    backgroundColor: '#4caf50',
                    height: '100%',
                    borderRadius: '4px',
                    transition: 'width 0.3s ease'
                  }} />
                </div>
              )}
              {upload.error && (
                <div style={{ color: 'red', fontSize: '12px' }}>
                  {upload.error}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FileUploader;
```

### File Browser Component

```tsx
// FileBrowser.tsx
import React, { useState, useEffect } from 'react';
import ArgusCMSClient from './argus-client';

interface File {
  id: string;
  filename: string;
  size: number;
  mimeType: string;
  isPublic: boolean;
  createdAt: string;
}

interface FileBrowserProps {
  apiKey: string;
  baseUrl: string;
}

const FileBrowser: React.FC<FileBrowserProps> = ({ apiKey, baseUrl }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  
  const client = new ArgusCMSClient(baseUrl, apiKey);

  const loadFiles = async () => {
    setLoading(true);
    const result = await client.listFiles({
      page,
      limit: 20,
      search: search || undefined
    });

    if (result.data) {
      setFiles(result.data.files);
      setTotalPages(result.data.pagination.pages);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadFiles();
  }, [page, search]);

  const handleDelete = async (fileId: string) => {
    if (!confirm('Are you sure you want to delete this file?')) return;

    const result = await client.deleteFile(fileId);
    if (!result.error) {
      setFiles(prev => prev.filter(f => f.id !== fileId));
    } else {
      alert(`Delete failed: ${result.error}`);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  return (
    <div className="file-browser">
      <div style={{ marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Search files..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          style={{
            padding: '8px 12px',
            border: '1px solid #ddd',
            borderRadius: '4px',
            width: '300px'
          }}
        />
      </div>

      {loading ? (
        <p>Loading files...</p>
      ) : (
        <>
          <div className="file-list">
            {files.length === 0 ? (
              <p>No files found</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #ddd' }}>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Name</th>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Size</th>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Type</th>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Visibility</th>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Created</th>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file.id} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '8px' }}>{file.filename}</td>
                      <td style={{ padding: '8px' }}>{formatFileSize(file.size)}</td>
                      <td style={{ padding: '8px' }}>{file.mimeType}</td>
                      <td style={{ padding: '8px' }}>
                        <span style={{
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          backgroundColor: file.isPublic ? '#e8f5e8' : '#fff3cd',
                          color: file.isPublic ? '#2d5a3d' : '#856404'
                        }}>
                          {file.isPublic ? 'Public' : 'Private'}
                        </span>
                      </td>
                      <td style={{ padding: '8px' }}>
                        {new Date(file.createdAt).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <button
                          onClick={() => handleDelete(file.id)}
                          style={{
                            padding: '4px 8px',
                            border: 'none',
                            borderRadius: '4px',
                            backgroundColor: '#dc3545',
                            color: 'white',
                            cursor: 'pointer'
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div style={{ marginTop: '20px', textAlign: 'center' }}>
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                style={{ marginRight: '10px' }}
              >
                Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                style={{ marginLeft: '10px' }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default FileBrowser;
```

## Error Handling

### Comprehensive Error Handling Example

```typescript
// error-handler.ts
interface ApiError {
  error: string;
  details?: any;
  status?: number;
}

class ArgusCMSError extends Error {
  public status: number;
  public details: any;

  constructor(message: string, status: number = 500, details?: any) {
    super(message);
    this.name = 'ArgusCMSError';
    this.status = status;
    this.details = details;
  }
}

// Enhanced client with better error handling
class RobustArgusCMSClient extends ArgusCMSClient {
  private async requestWithRetry<T = any>(
    endpoint: string,
    options: RequestInit = {},
    maxRetries: number = 3
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(`${this.baseUrl}${endpoint}`, {
          ...options,
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json',
            ...options.headers,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          const error = new ArgusCMSError(
            data.error || 'Request failed',
            response.status,
            data.details
          );

          // Don't retry on client errors (4xx)
          if (response.status >= 400 && response.status < 500) {
            throw error;
          }

          // Retry on server errors (5xx) and rate limits
          if (attempt === maxRetries) {
            throw error;
          }

          // Exponential backoff
          await new Promise(resolve => 
            setTimeout(resolve, Math.pow(2, attempt) * 1000)
          );
          continue;
        }

        return data;
      } catch (error) {
        lastError = error as Error;
        
        if (error instanceof ArgusCMSError) {
          throw error;
        }

        // Network errors - retry
        if (attempt === maxRetries) {
          throw new ArgusCMSError(
            'Network error after retries',
            0,
            lastError.message
          );
        }

        await new Promise(resolve => 
          setTimeout(resolve, Math.pow(2, attempt) * 1000)
        );
      }
    }

    throw lastError!;
  }

  // Usage in upload with progress and error recovery
  async uploadFileWithRecovery(
    file: File,
    isPublic = false,
    onProgress?: (progress: number) => void
  ): Promise<{ fileId: string }> {
    try {
      onProgress?.(10); // Getting upload URL

      const uploadData = await this.requestWithRetry('/api/files', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          size: file.size,
          isPublic,
        }),
      });

      onProgress?.(30); // Got upload URL

      const { uploadUrl, fileId } = uploadData;

      // Upload with progress tracking
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const progress = 30 + (e.loaded / e.total) * 70; // 30-100%
            onProgress?.(progress);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            onProgress?.(100);
            resolve({ fileId });
          } else {
            reject(new ArgusCMSError('Upload failed', xhr.status));
          }
        });

        xhr.addEventListener('error', () => {
          reject(new ArgusCMSError('Upload network error'));
        });

        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

    } catch (error) {
      if (error instanceof ArgusCMSError) {
        // Handle specific error types
        switch (error.status) {
          case 401:
            throw new ArgusCMSError('Invalid API key', 401);
          case 403:
            throw new ArgusCMSError('Insufficient permissions', 403);
          case 413:
            throw new ArgusCMSError('File too large', 413);
          case 429:
            throw new ArgusCMSError('Rate limit exceeded', 429, {
              retryAfter: error.details?.reset_at
            });
          default:
            throw error;
        }
      }
      throw error;
    }
  }
}
```

## Best Practices

### 1. API Key Security

```typescript
// ✅ Good: Store API keys securely
const apiKey = process.env.ARGUS_API_KEY;

// ❌ Bad: Hardcode API keys
const apiKey = 'sk_abc123...';

// ✅ Good: Validate API key format
function isValidApiKey(key: string): boolean {
  return /^sk_[a-zA-Z0-9]{40,}$/.test(key);
}
```

### 2. Rate Limit Handling

```typescript
class RateLimitAwareClient extends ArgusCMSClient {
  private rateLimitReset?: Date;

  async request(endpoint: string, options: RequestInit = {}) {
    // Check if we're still rate limited
    if (this.rateLimitReset && new Date() < this.rateLimitReset) {
      const waitTime = this.rateLimitReset.getTime() - Date.now();
      throw new Error(`Rate limited. Reset in ${Math.ceil(waitTime / 1000)}s`);
    }

    try {
      const response = await super.request(endpoint, options);
      
      // Clear rate limit on successful request
      this.rateLimitReset = undefined;
      
      return response;
    } catch (error: any) {
      // Handle rate limit responses
      if (error.status === 429 && error.details?.reset_at) {
        this.rateLimitReset = new Date(error.details.reset_at);
      }
      throw error;
    }
  }
}
```

### 3. File Validation

```typescript
function validateFile(file: File): { valid: boolean; error?: string } {
  // Size check (5GB)
  if (file.size > 5 * 1024 * 1024 * 1024) {
    return { valid: false, error: 'File too large (max 5GB)' };
  }

  // Type check
  const allowedTypes = [
    'image/', 'video/', 'audio/', 'text/',
    'application/pdf',
    'application/json',
    'application/zip'
  ];

  const isAllowed = allowedTypes.some(type => 
    file.type.startsWith(type) || file.type === type
  );

  if (!isAllowed) {
    return { valid: false, error: 'File type not allowed' };
  }

  return { valid: true };
}
```

### 4. Efficient Batch Operations

```typescript
async function batchUpload(
  files: File[], 
  client: ArgusCMSClient,
  concurrency = 3
): Promise<Array<{ file: File; result: any }>> {
  const results: Array<{ file: File; result: any }> = [];
  
  // Process files in batches
  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    
    const batchPromises = batch.map(async (file) => {
      try {
        const result = await client.uploadFile(file);
        return { file, result };
      } catch (error) {
        return { file, result: { error: error.message } };
      }
    });

    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);
    
    // Small delay between batches to avoid overwhelming the server
    if (i + concurrency < files.length) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  return results;
}
```

### 5. Monitoring and Logging

```typescript
class MonitoredArgusCMSClient extends ArgusCMSClient {
  private metrics = {
    requests: 0,
    errors: 0,
    uploads: 0,
    downloadBytes: 0
  };

  async request(endpoint: string, options: RequestInit = {}) {
    this.metrics.requests++;
    
    const startTime = Date.now();
    
    try {
      const result = await super.request(endpoint, options);
      
      const duration = Date.now() - startTime;
      console.log(`API Request: ${options.method || 'GET'} ${endpoint} (${duration}ms)`);
      
      return result;
    } catch (error) {
      this.metrics.errors++;
      console.error(`API Error: ${options.method || 'GET'} ${endpoint}`, error);
      throw error;
    }
  }

  async uploadFile(file: File, isPublic = false) {
    try {
      const result = await super.uploadFile(file, isPublic);
      this.metrics.uploads++;
      console.log(`File uploaded: ${file.name} (${file.size} bytes)`);
      return result;
    } catch (error) {
      console.error(`Upload failed: ${file.name}`, error);
      throw error;
    }
  }

  getMetrics() {
    return { ...this.metrics };
  }
}
```

This comprehensive guide should help you integrate ArgusCMS into your applications effectively. Remember to always handle errors gracefully, validate inputs, and follow security best practices when working with APIs.