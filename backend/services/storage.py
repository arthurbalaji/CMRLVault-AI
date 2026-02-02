import os
import uuid
import aiofiles
from config import settings


async def save_uploaded_file(file_content: bytes, filename: str) -> tuple[str, str]:
    """
    Save uploaded file to storage.
    Returns tuple of (storage_path, storage_url).
    """
    # Create uploads directory if it doesn't exist
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Generate unique filename
    file_id = str(uuid.uuid4())
    ext = os.path.splitext(filename)[1] if '.' in filename else ''
    unique_filename = f"{file_id}{ext}"
    
    storage_path = os.path.join(settings.UPLOAD_DIR, unique_filename)
    
    # Save file asynchronously
    async with aiofiles.open(storage_path, 'wb') as f:
        await f.write(file_content)
    
    storage_url = f"/uploads/{unique_filename}"
    
    return storage_path, storage_url


async def delete_file(storage_path: str) -> bool:
    """Delete a file from storage."""
    try:
        if os.path.exists(storage_path):
            os.remove(storage_path)
            return True
        return False
    except Exception:
        return False


async def get_file_content(storage_path: str) -> bytes:
    """Read file content from storage."""
    async with aiofiles.open(storage_path, 'rb') as f:
        return await f.read()
