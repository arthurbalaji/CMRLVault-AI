import io
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from datetime import datetime

def generate_redacted_pdf(content: str, document_name: str, user_email: str, expiry: datetime) -> io.BytesIO:
    """
    Generate a professional PDF with redacted content, warnings and watermarks.
    Used for emergency redacted access.
    """
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, 
        pagesize=letter,
        topMargin=1*inch,
        bottomMargin=1*inch,
        leftMargin=0.75*inch,
        rightMargin=0.75*inch
    )
    
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=16,
        textColor=colors.darkblue,
        spaceAfter=12,
        alignment=TA_CENTER
    )
    
    warning_style = ParagraphStyle(
        'Warning',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        backColor=colors.red,
        borderPadding=10,
        alignment=TA_CENTER,
        spaceAfter=20
    )
    
    info_style = ParagraphStyle(
        'Info',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.grey,
        alignment=TA_CENTER,
        spaceAfter=15
    )
    
    content_style = ParagraphStyle(
        'Content',
        parent=styles['Normal'],
        fontSize=10,
        leading=14,
        textColor=colors.black,
        spaceAfter=8
    )
    
    redacted_style = ParagraphStyle(
        'Redacted',
        parent=styles['Normal'],
        fontSize=10,
        leading=14,
        textColor=colors.red,
        backColor=colors.Color(1, 0.9, 0.9),  # Light red background
        spaceAfter=8
    )

    story = []
    
    # Header with Classification Banner
    story.append(Paragraph("⚠️ CLASSIFIED DOCUMENT - EMERGENCY ACCESS ⚠️", warning_style))
    
    # Document Title
    safe_name = document_name.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    story.append(Paragraph(f"<b>{safe_name}</b>", title_style))
    
    # Access Information Table
    access_data = [
        ['Access Type:', 'REDACTED (Partial View)'],
        ['Authorized User:', user_email],
        ['Generated At:', datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')],
        ['Access Expires:', expiry.strftime('%Y-%m-%d %H:%M:%S UTC') if expiry else 'N/A'],
    ]
    
    access_table = Table(access_data, colWidths=[1.5*inch, 4.5*inch])
    access_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.Color(0.9, 0.9, 0.95)),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
        ('ALIGN', (0, 0), (0, -1), 'RIGHT'),
        ('ALIGN', (1, 0), (1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.lightgrey),
    ]))
    story.append(access_table)
    story.append(Spacer(1, 20))
    
    # Divider line
    story.append(Paragraph("─" * 80, info_style))
    story.append(Spacer(1, 10))
    
    # Document Content Section
    story.append(Paragraph("<b>DOCUMENT CONTENT (REDACTED)</b>", ParagraphStyle(
        'SectionHeader',
        parent=styles['Heading2'],
        fontSize=12,
        textColor=colors.darkblue,
        spaceAfter=10
    )))
    
    # Process content line by line
    for line in content.split('\n'):
        if not line.strip():
            story.append(Spacer(1, 6))
            continue
            
        # Escape HTML characters
        safe_line = line.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
        
        # Check for redaction markers and style accordingly
        if '[REDACTED' in line or '████' in line or '[REMOVED' in line:
            # Replace redaction markers with visible blocks
            formatted_line = safe_line.replace('[REDACTED]', '█████████')
            formatted_line = formatted_line.replace('[REDACTED-', '<font color="red">[REDACTED-')
            formatted_line = formatted_line.replace(']', ']</font>').replace(']]', ']')
            story.append(Paragraph(f"<font color='red'>{formatted_line}</font>", redacted_style))
        else:
            story.append(Paragraph(safe_line, content_style))
    
    story.append(Spacer(1, 20))
    
    # Footer disclaimer
    disclaimer_style = ParagraphStyle(
        'Disclaimer',
        parent=styles['Normal'],
        fontSize=8,
        textColor=colors.grey,
        alignment=TA_CENTER,
        spaceBefore=20
    )
    story.append(Paragraph("─" * 80, info_style))
    story.append(Paragraph(
        "This document was generated under Emergency Access Protocol. "
        "All access is logged and monitored. Unauthorized distribution is strictly prohibited. "
        "This redacted view was generated by CMRLVault AI 2.0.",
        disclaimer_style
    ))
    
    # Watermark function
    def add_watermark(canvas, doc):
        canvas.saveState()
        
        # Diagonal watermark
        canvas.setFont('Helvetica-Bold', 50)
        canvas.setFillColor(colors.Color(0.9, 0.9, 0.9, alpha=0.3))
        canvas.translate(300, 400)
        canvas.rotate(45)
        canvas.drawCentredString(0, 0, "CONFIDENTIAL")
        canvas.rotate(-45)
        canvas.translate(-300, -400)
        
        # Second watermark lower
        canvas.translate(300, 200)
        canvas.rotate(45)
        canvas.drawCentredString(0, 0, "REDACTED")
        canvas.restoreState()
        
        # Footer
        canvas.saveState()
        canvas.setFont('Helvetica', 8)
        canvas.setFillColor(colors.grey)
        canvas.drawString(0.75*inch, 0.5*inch, f"Emergency Access for {user_email}")
        canvas.drawRightString(7.75*inch, 0.5*inch, f"Page {doc.page}")
        
        # Top banner
        canvas.setFillColor(colors.Color(0.8, 0, 0))
        canvas.rect(0, 10.5*inch, 8.5*inch, 0.25*inch, fill=1, stroke=0)
        canvas.setFillColor(colors.white)
        canvas.setFont('Helvetica-Bold', 10)
        canvas.drawCentredString(4.25*inch, 10.55*inch, "EMERGENCY ACCESS - REDACTED DOCUMENT")
        
        canvas.restoreState()

    doc.build(story, onFirstPage=add_watermark, onLaterPages=add_watermark)
    
    buffer.seek(0)
    return buffer
