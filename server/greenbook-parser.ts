export interface ParsedContact {
  title: string;
  name: string;
  assignments: string;
  email: string;
  phone: string;
  cell: string;
  twitter: string;
  status?: "new" | "update" | "unchanged";
  existingId?: string;
}

export function parseGreenBookText(text: string, schoolName: string): ParsedContact[] {
  const contacts: ParsedContact[] = [];
  
  const emailPattern = /([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  const phonePattern = /(\d{3}[-.]?\d{3}[-.]?\d{4})/g;
  const twitterPattern = /@([a-zA-Z0-9_]+)/g;
  
  const lines = text.split('\n').filter(line => line.trim());
  
  for (const line of lines) {
    if (line.includes('TitleNameAssignments') || line.trim().length < 5) continue;
    
    const emails = line.match(emailPattern) || [];
    if (emails.length === 0) continue;
    
    for (const email of emails) {
      const emailIndex = line.indexOf(email);
      const beforeEmail = line.substring(0, emailIndex).trim();
      const afterEmail = line.substring(emailIndex + email.length).trim();
      
      const phones = afterEmail.match(phonePattern) || [];
      const twitters = afterEmail.match(twitterPattern) || [];
      
      let title = "";
      let name = "";
      let assignments = "";
      
      const titlePatterns = [
        /^(Head Coach|HC|Asst\.? Head Coach|AHC|Offensive Coordinator|OC|Defensive Coordinator|DC|Special Teams Coordinator|STC|Position Coach|Asst\.? Coach|AC|Director|Dir|Coordinator|Recruiting|Admin|Graduate Asst|GA|Quality Control|QC|Analyst|Deputy|Associate|Asst\.?|Sr\.?|Vice)/i
      ];
      
      let titleMatch = null;
      for (const pattern of titlePatterns) {
        titleMatch = beforeEmail.match(pattern);
        if (titleMatch) break;
      }
      
      if (titleMatch) {
        const titleEndIndex = beforeEmail.indexOf(titleMatch[0]) + titleMatch[0].length;
        title = beforeEmail.substring(0, titleEndIndex).trim();
        const remainder = beforeEmail.substring(titleEndIndex).trim();
        
        const nameParts = remainder.split(/(?=[A-Z][a-z])/);
        if (nameParts.length >= 2) {
          name = nameParts.slice(0, 2).join('').trim();
          assignments = nameParts.slice(2).join('').trim();
        } else {
          name = remainder;
        }
      } else {
        const words = beforeEmail.split(/(?=[A-Z])/);
        if (words.length >= 2) {
          name = words.slice(-2).join('');
          title = words.slice(0, -2).join('');
        } else {
          name = beforeEmail;
        }
      }
      
      if (name && email) {
        contacts.push({
          title: cleanField(title),
          name: cleanField(name),
          assignments: cleanField(assignments),
          email: email.toLowerCase(),
          phone: phones[0] || "",
          cell: phones[1] || "",
          twitter: twitters[0] ? twitters[0].replace('@', '') : "",
        });
      }
    }
  }
  
  return contacts;
}

export function parseCSVRow(row: Record<string, any>): ParsedContact | null {
  const getField = (row: Record<string, any>, ...keys: string[]): string => {
    for (const key of keys) {
      const normalizedKey = Object.keys(row).find(
        k => k.toLowerCase().replace(/[_\s-]/g, '') === key.toLowerCase().replace(/[_\s-]/g, '')
      );
      if (normalizedKey && row[normalizedKey]) {
        return String(row[normalizedKey]).trim();
      }
    }
    return "";
  };

  const name = getField(row, 'name', 'fullname', 'full_name', 'coachname', 'coach_name', 'staffname');
  const email = getField(row, 'email', 'e-mail', 'emailaddress', 'email_address');
  
  if (!name) return null;
  
  return {
    title: getField(row, 'title', 'position', 'jobtitle', 'job_title', 'role'),
    name,
    assignments: getField(row, 'assignments', 'duties', 'responsibilities'),
    email: email.toLowerCase(),
    phone: getField(row, 'phone', 'telephone', 'phonenumber', 'phone_number', 'office'),
    cell: getField(row, 'cell', 'mobile', 'cellphone', 'cell_phone'),
    twitter: getField(row, 'twitter', 'x', 'handle', 'twitterhandle').replace('@', ''),
  };
}

function cleanField(str: string): string {
  return str
    .replace(/\s+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
}

export function generateCSVTemplate(): string {
  const headers = ['title', 'name', 'assignments', 'email', 'phone', 'cell', 'twitter'];
  const exampleRow = ['Head Coach', 'John Smith', 'Football Operations', 'jsmith@university.edu', '555-123-4567', '555-987-6543', 'CoachSmith'];
  return [headers.join(','), exampleRow.join(',')].join('\n');
}
