import io
import zipfile
from typing import Optional, List, Tuple
from PyPDF2 import PdfReader

# OCR Support Flag
OCR_AVAILABLE = False
try:
    import pytesseract
    from PIL import Image
    OCR_AVAILABLE = True
except ImportError:
    pass


def perform_ocr(image_bytes: bytes) -> str:
    """Perform OCR on image bytes using Tesseract."""
    if not OCR_AVAILABLE:
        return ""
    try:
        img = Image.open(io.BytesIO(image_bytes))
        # Convert to RGB if necessary
        if img.mode in ('RGBA', 'P'):
            img = img.convert('RGB')
        # Perform OCR
        text = pytesseract.image_to_string(img, lang='eng')
        return text.strip()
    except Exception as e:
        return ""


def perform_ocr_on_pil_image(img: 'Image.Image') -> str:
    """Perform OCR on a PIL Image object."""
    if not OCR_AVAILABLE:
        return ""
    try:
        # Convert to RGB if necessary
        if img.mode in ('RGBA', 'P'):
            img = img.convert('RGB')
        # Perform OCR
        text = pytesseract.image_to_string(img, lang='eng')
        return text.strip()
    except Exception as e:
        return ""


def extract_images_from_docx(file_content: bytes) -> List[Tuple[str, bytes]]:
    """Extract all images from a Word document (.docx)."""
    images = []
    try:
        docx_file = io.BytesIO(file_content)
        with zipfile.ZipFile(docx_file) as z:
            # Images are stored in word/media/
            for file_name in z.namelist():
                if file_name.startswith('word/media/'):
                    ext = file_name.lower().split('.')[-1]
                    if ext in ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff']:
                        image_data = z.read(file_name)
                        images.append((file_name, image_data))
    except Exception as e:
        pass
    return images


def extract_images_from_pptx(file_content: bytes) -> List[Tuple[str, bytes]]:
    """Extract all images from a PowerPoint presentation (.pptx)."""
    images = []
    try:
        pptx_file = io.BytesIO(file_content)
        with zipfile.ZipFile(pptx_file) as z:
            # Images are stored in ppt/media/
            for file_name in z.namelist():
                if file_name.startswith('ppt/media/'):
                    ext = file_name.lower().split('.')[-1]
                    if ext in ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff']:
                        image_data = z.read(file_name)
                        images.append((file_name, image_data))
    except Exception as e:
        pass
    return images


def extract_text_from_pdf(file_content: bytes) -> str:
    """Extract text content from a PDF file, including OCR for scanned pages."""
    try:
        pdf_file = io.BytesIO(file_content)
        reader = PdfReader(pdf_file)
        
        text_parts = []
        for page_num, page in enumerate(reader.pages, 1):
            page_text = page.extract_text()
            if page_text and page_text.strip():
                text_parts.append(f"--- Page {page_num} ---\n{page_text}")
        
        if not text_parts:
            # Try OCR on PDF pages if no text extracted
            if OCR_AVAILABLE:
                try:
                    import pdf2image
                    images = pdf2image.convert_from_bytes(file_content)
                    for i, img in enumerate(images, 1):
                        ocr_text = perform_ocr_on_pil_image(img)
                        if ocr_text:
                            text_parts.append(f"--- Page {i} (OCR) ---\n{ocr_text}")
                except ImportError:
                    pass
            
            if not text_parts:
                return "[PDF contains no extractable text - may be scanned images without OCR capability]"
        
        return "\n\n".join(text_parts)
    except Exception as e:
        return f"[Error extracting PDF text: {str(e)}]"


def extract_text_from_docx(file_content: bytes) -> str:
    """Extract text from Word document (.docx) including OCR for embedded images."""
    try:
        from docx import Document
        
        docx_file = io.BytesIO(file_content)
        doc = Document(docx_file)
        
        text_parts = []
        
        # Extract paragraphs
        for para in doc.paragraphs:
            if para.text.strip():
                text_parts.append(para.text)
        
        # Extract text from tables
        for table in doc.tables:
            table_text = []
            for row in table.rows:
                row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_text:
                    table_text.append(" | ".join(row_text))
            if table_text:
                text_parts.append("\n[Table]\n" + "\n".join(table_text) + "\n[/Table]")
        
        # Extract and OCR embedded images
        if OCR_AVAILABLE:
            images = extract_images_from_docx(file_content)
            if images:
                image_texts = []
                for img_name, img_data in images:
                    ocr_text = perform_ocr(img_data)
                    if ocr_text:
                        image_texts.append(f"[Image: {img_name.split('/')[-1]}]\n{ocr_text}")
                
                if image_texts:
                    text_parts.append("\n--- Embedded Images (OCR) ---")
                    text_parts.extend(image_texts)
        
        if not text_parts:
            return "[Word document contains no extractable text]"
        
        return "\n".join(text_parts)
    except ImportError:
        # Fallback to XML parsing if python-docx not available
        return extract_text_from_docx_xml(file_content)
    except Exception as e:
        return f"[Error extracting Word text: {str(e)}]"


def extract_text_from_docx_xml(file_content: bytes) -> str:
    """Fallback: Extract text from .docx using XML parsing."""
    try:
        import zipfile
        import xml.etree.ElementTree as ET
        
        docx_file = io.BytesIO(file_content)
        with zipfile.ZipFile(docx_file) as z:
            if 'word/document.xml' in z.namelist():
                xml_content = z.read('word/document.xml')
                tree = ET.fromstring(xml_content)
                
                namespaces = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
                text_parts = []
                
                # Find all paragraph elements and extract text
                for para in tree.iter():
                    if para.tag.endswith('}p'):
                        para_text = []
                        for elem in para.iter():
                            if elem.tag.endswith('}t') and elem.text:
                                para_text.append(elem.text)
                        if para_text:
                            text_parts.append(''.join(para_text))
                
                return '\n'.join(text_parts)
        
        return "[Unable to extract text from Word document]"
    except Exception as e:
        return f"[Error extracting Word text: {str(e)}]"


def extract_text_from_pptx(file_content: bytes) -> str:
    """Extract text from PowerPoint presentation (.pptx) including OCR for embedded images."""
    try:
        from pptx import Presentation
        
        pptx_file = io.BytesIO(file_content)
        prs = Presentation(pptx_file)
        
        text_parts = []
        
        for slide_num, slide in enumerate(prs.slides, 1):
            slide_text = [f"--- Slide {slide_num} ---"]
            
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    slide_text.append(shape.text)
                
                # Extract text from tables
                if shape.has_table:
                    table = shape.table
                    for row in table.rows:
                        row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                        if row_text:
                            slide_text.append(" | ".join(row_text))
            
            if len(slide_text) > 1:  # More than just the header
                text_parts.append("\n".join(slide_text))
        
        # Extract and OCR embedded images from slides
        if OCR_AVAILABLE:
            images = extract_images_from_pptx(file_content)
            if images:
                image_texts = []
                for img_name, img_data in images:
                    ocr_text = perform_ocr(img_data)
                    if ocr_text:
                        image_texts.append(f"[Image: {img_name.split('/')[-1]}]\n{ocr_text}")
                
                if image_texts:
                    text_parts.append("\n--- Embedded Images (OCR) ---")
                    text_parts.extend(image_texts)
        
        if not text_parts:
            return "[PowerPoint contains no extractable text]"
        
        return "\n\n".join(text_parts)
    except ImportError:
        return extract_text_from_pptx_xml(file_content)
    except Exception as e:
        return f"[Error extracting PowerPoint text: {str(e)}]"


def extract_text_from_pptx_xml(file_content: bytes) -> str:
    """Fallback: Extract text from .pptx using XML parsing."""
    try:
        import zipfile
        import xml.etree.ElementTree as ET
        
        pptx_file = io.BytesIO(file_content)
        text_parts = []
        
        with zipfile.ZipFile(pptx_file) as z:
            slide_files = sorted([f for f in z.namelist() if f.startswith('ppt/slides/slide') and f.endswith('.xml')])
            
            for slide_num, slide_file in enumerate(slide_files, 1):
                xml_content = z.read(slide_file)
                tree = ET.fromstring(xml_content)
                
                slide_text = [f"--- Slide {slide_num} ---"]
                for elem in tree.iter():
                    if elem.tag.endswith('}t') and elem.text and elem.text.strip():
                        slide_text.append(elem.text.strip())
                
                if len(slide_text) > 1:
                    text_parts.append('\n'.join(slide_text))
        
        return '\n\n'.join(text_parts) if text_parts else "[PowerPoint contains no extractable text]"
    except Exception as e:
        return f"[Error extracting PowerPoint text: {str(e)}]"


def extract_text_from_excel(file_content: bytes, filename: str = "") -> str:
    """Extract text from Excel file (.xlsx) using openpyxl."""
    try:
        from openpyxl import load_workbook
        
        xlsx_file = io.BytesIO(file_content)
        wb = load_workbook(xlsx_file, read_only=True, data_only=True)
        
        text_parts = []
        
        for sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            sheet_text = [f"--- Sheet: {sheet_name} ---"]
            
            for row in sheet.iter_rows():
                row_values = []
                for cell in row:
                    if cell.value is not None:
                        row_values.append(str(cell.value).strip())
                if any(row_values):
                    sheet_text.append(" | ".join(row_values))
            
            if len(sheet_text) > 1:
                text_parts.append('\n'.join(sheet_text))
        
        wb.close()
        
        if not text_parts:
            return "[Excel file contains no data]"
        
        return '\n\n'.join(text_parts)
    except ImportError:
        return extract_text_from_excel_xml(file_content)
    except Exception as e:
        return f"[Error extracting Excel text: {str(e)}]"


def extract_text_from_excel_xml(file_content: bytes) -> str:
    """Fallback: Extract text from .xlsx using XML parsing."""
    try:
        import zipfile
        import xml.etree.ElementTree as ET
        
        xlsx_file = io.BytesIO(file_content)
        text_parts = []
        
        with zipfile.ZipFile(xlsx_file) as z:
            if 'xl/sharedStrings.xml' in z.namelist():
                xml_content = z.read('xl/sharedStrings.xml')
                tree = ET.fromstring(xml_content)
                
                for elem in tree.iter():
                    if elem.tag.endswith('}t') and elem.text and elem.text.strip():
                        text_parts.append(elem.text.strip())
        
        return ' '.join(text_parts) if text_parts else "[Excel file contains no text]"
    except Exception as e:
        return f"[Error extracting Excel text: {str(e)}]"


def extract_text_from_csv(file_content: bytes) -> str:
    """Extract text from CSV file."""
    try:
        import csv
        
        # Try different encodings
        for encoding in ['utf-8', 'latin-1', 'cp1252']:
            try:
                text = file_content.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        else:
            return "[Unable to decode CSV file]"
        
        # Parse CSV
        reader = csv.reader(io.StringIO(text))
        rows = []
        for row in reader:
            if any(cell.strip() for cell in row):
                rows.append(" | ".join(cell.strip() for cell in row if cell.strip()))
        
        if not rows:
            return "[CSV file is empty]"
        
        return "[CSV Data]\n" + "\n".join(rows)
    except Exception as e:
        return f"[Error extracting CSV text: {str(e)}]"


def extract_text_from_image(file_content: bytes, filename: str) -> str:
    """Extract text from image files using OCR and metadata."""
    try:
        from PIL import Image
        
        img_file = io.BytesIO(file_content)
        img = Image.open(img_file)
        
        # Get image info
        width, height = img.size
        format_name = img.format or "Unknown"
        mode = img.mode
        
        info_parts = [
            f"[Image File: {filename}]",
            f"[Format: {format_name}]",
            f"[Dimensions: {width} x {height} pixels]",
            f"[Color Mode: {mode}]",
            f"[File Size: {len(file_content) / 1024:.1f} KB]",
        ]
        
        # Try to get EXIF data if available
        if hasattr(img, '_getexif') and img._getexif():
            exif = img._getexif()
            if exif:
                # Common EXIF tags
                exif_tags = {
                    270: 'ImageDescription',
                    315: 'Artist',
                    33432: 'Copyright',
                    306: 'DateTime',
                }
                for tag_id, tag_name in exif_tags.items():
                    if tag_id in exif and exif[tag_id]:
                        info_parts.append(f"[{tag_name}: {exif[tag_id]}]")
        
        # Perform OCR to extract text from the image
        if OCR_AVAILABLE:
            ocr_text = perform_ocr(file_content)
            if ocr_text:
                info_parts.append("\n--- Extracted Text (OCR) ---")
                info_parts.append(ocr_text)
            else:
                info_parts.append("\n[No readable text detected in image via OCR]")
        else:
            info_parts.append("\n[OCR not available - install pytesseract for text extraction from images]")
        
        return "\n".join(info_parts)
    except ImportError:
        return extract_text_from_image_basic(file_content, filename)
    except Exception as e:
        return extract_text_from_image_basic(file_content, filename)


def extract_text_from_image_basic(file_content: bytes, filename: str) -> str:
    """Basic image info without PIL."""
    file_size_kb = len(file_content) / 1024
    ext = filename.split('.')[-1].upper() if '.' in filename else 'IMAGE'
    
    return f"""[Image File: {filename}]
[Format: {ext}]
[Size: {file_size_kb:.1f} KB]
[Note: Image content requires visual inspection or OCR. AI classification based on filename and metadata.]"""


def extract_text_from_file(file_content: bytes, file_type: str, filename: str = "") -> str:
    """Extract text from various file types.
    
    Args:
        file_content: Raw bytes of the file
        file_type: MIME type of the file
        filename: Original filename (used for extension detection)
    
    Returns:
        Extracted text content
    """
    file_type_lower = file_type.lower() if file_type else ""
    filename_lower = filename.lower() if filename else ""
    
    # PDF files
    if 'pdf' in file_type_lower or filename_lower.endswith('.pdf'):
        return extract_text_from_pdf(file_content)
    
    # Word documents
    if 'wordprocessingml' in file_type_lower or 'msword' in file_type_lower or \
       filename_lower.endswith('.docx') or filename_lower.endswith('.doc'):
        if filename_lower.endswith('.docx') or 'wordprocessingml' in file_type_lower:
            return extract_text_from_docx(file_content)
        else:
            return "[Legacy .doc format detected. For best results, please convert to .docx format.]"
    
    # PowerPoint presentations
    if 'presentationml' in file_type_lower or 'powerpoint' in file_type_lower or \
       filename_lower.endswith('.pptx') or filename_lower.endswith('.ppt'):
        if filename_lower.endswith('.pptx') or 'presentationml' in file_type_lower:
            return extract_text_from_pptx(file_content)
        else:
            return "[Legacy .ppt format detected. For best results, please convert to .pptx format.]"
    
    # Excel files
    if 'spreadsheetml' in file_type_lower or 'excel' in file_type_lower or \
       filename_lower.endswith('.xlsx') or filename_lower.endswith('.xls'):
        if filename_lower.endswith('.xlsx') or 'spreadsheetml' in file_type_lower:
            return extract_text_from_excel(file_content, filename)
        else:
            return "[Legacy .xls format detected. For best results, please convert to .xlsx format.]"
    
    # CSV files
    if 'csv' in file_type_lower or filename_lower.endswith('.csv'):
        return extract_text_from_csv(file_content)
    
    # Image files
    image_extensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.svg']
    image_types = ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp', 'image/tiff', 'image/svg']
    if any(filename_lower.endswith(ext) for ext in image_extensions) or \
       any(img_type in file_type_lower for img_type in image_types):
        return extract_text_from_image(file_content, filename)
    
    # JSON files - pretty format
    if 'json' in file_type_lower or filename_lower.endswith('.json'):
        try:
            import json
            text = file_content.decode('utf-8')
            data = json.loads(text)
            return f"[JSON Document]\n{json.dumps(data, indent=2)}"
        except:
            return file_content.decode('utf-8', errors='replace')
    
    # Text-based files
    text_extensions = ['.txt', '.md', '.xml', '.html', '.css', '.js', '.py', '.java', '.c', '.cpp', '.h', '.log', '.yaml', '.yml', '.ini', '.cfg', '.conf']
    text_types = ['text/plain', 'text/markdown', 'text/xml', 'text/html', 'application/xml']
    if any(filename_lower.endswith(ext) for ext in text_extensions) or \
       any(txt_type in file_type_lower for txt_type in text_types):
        # Try different encodings
        for encoding in ['utf-8', 'utf-16', 'latin-1', 'cp1252']:
            try:
                return file_content.decode(encoding)
            except UnicodeDecodeError:
                continue
        return file_content.decode('utf-8', errors='replace')
    
    # Fallback: Try to decode as text
    try:
        decoded = file_content.decode('utf-8')
        # Check if it looks like text
        printable_ratio = sum(c.isprintable() or c in '\n\r\t' for c in decoded) / len(decoded) if decoded else 0
        if printable_ratio > 0.9:
            return decoded
    except:
        pass
    
    return f"[Binary file: {filename or 'unknown'}. Content type: {file_type}. Text extraction not supported for this format.]"
