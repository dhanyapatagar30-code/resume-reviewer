// Test data: a strong resume + matching job, and a weak resume + mismatched job.
// In practice (mock AI) mode the first pair scores above 90 and the second below 50.

exports.STRONG_RESUME = `Priya Sharma
Mysuru, Karnataka | priya.sharma@email.com | +91 98765 43210 | github.com/priyasharma

SUMMARY
Junior Full Stack Developer with a BCA degree and 1 year of hands-on experience building production web applications with React, Node.js, Express and SQL. Delivered 3 full-stack projects used by 500+ users, with automated testing, Docker deployment and CI/CD pipelines.

TECHNICAL SKILLS
Languages: JavaScript (ES6+), Python, SQL, HTML5, CSS3
Frontend: React, Vite, responsive design
Backend: Node.js, Express, REST APIs, JWT authentication, bcrypt
Databases: SQLite, MySQL, PostgreSQL
Tools: Git, GitHub, Docker, GitHub Actions (CI/CD), Postman
Practices: Agile/Scrum, unit and integration testing, code reviews

EXPERIENCE
Full Stack Developer Intern | TechNova Solutions, Mysuru | Jan 2026 - Dec 2026
- Built 12 REST API endpoints with Node.js and Express serving 500+ active users, reducing average response time by 40% through SQL query optimization
- Developed 8 responsive React components, improving mobile usability scores from 68 to 94 on Lighthouse
- Implemented JWT authentication with bcrypt password hashing and rate limiting
- Wrote 45 automated tests with Jest, raising code coverage from 35% to 85% and cutting production bugs by 30%
- Containerised the application with Docker and set up a GitHub Actions CI/CD pipeline, reducing deployment time from 45 minutes to 8 minutes

PROJECTS
Resume Reviewer - AI Resume Scanner (React, Node.js, Express, SQLite, Docker)
- Built a full-stack app that scores resumes against job descriptions, used by 200+ testers
- Achieved 34 passing automated tests and 0 known vulnerabilities

EDUCATION
Bachelor of Computer Applications (BCA) | University of Mysore | 2023 - 2026 | CGPA: 8.7/10

CERTIFICATIONS
- Meta Front-End Developer Professional Certificate
- AWS Cloud Practitioner Essentials`;

exports.STRONG_JOB = `Junior Full Stack Developer

We are looking for a Junior Full Stack Developer to build web applications using React, Node.js, Express and SQL databases.

Responsibilities:
- Build responsive user interfaces with React, JavaScript (ES6+), HTML5 and CSS3
- Design and develop REST APIs using Node.js and Express
- Write SQL queries and design database schemas
- Implement authentication using JWT
- Write automated tests and fix bugs
- Use Git and GitHub, and work in an Agile team
- Deploy applications using Docker and CI/CD pipelines`;

exports.WEAK_RESUME = `ravi kumar
i am a fresher looking for a job in an it company. i finished college recently. i know some html and a little python. i did a college project on a library website. i am a hard working person and a quick learner. i am good at team work and i can work in any environment. i want to learn new things and grow in your company.

college project
worked on a library management website with my friends. helped the team with coding and testing. i also made some pages using html.

hobbies
cricket, music, travelling`;

exports.WEAK_JOB = `Backend Engineer

We are hiring a Backend Engineer to build scalable services for our payments platform.

Responsibilities:
- Design and build REST APIs using Java and Python
- Write and optimise SQL queries for high-traffic databases
- Deploy services on AWS using Docker and CI/CD pipelines
- Work on Linux servers and monitor production systems
- Use Git for version control and write automated tests
- Work in an Agile team with daily stand-ups

Requirements:
- 2+ years of backend development experience
- Strong knowledge of Java, Python, SQL and REST APIs
- Experience with AWS, Docker and Linux
- Good understanding of CI/CD and automated testing`;
