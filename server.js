const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const nodemailer = require("nodemailer");
const multer = require("multer");
const path = require("path");

const app = express();


app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));


const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Aditi#1802",
    database: "placement_dashboard"
});

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

db.connect((err) => {
    if (err) {
        console.log("Database connection failed:", err);
    } else {
        console.log("Connected to MySQL");
    }
});



let otpStore = {}; 

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: "aditi.1809home@gmail.com",       
        pass: "zqrbsvycdywxqfda"            
    }
});

app.post("/apply-job", upload.single("resume"), (req, res) => {

    const { email, job_id } = req.body;

    if (!req.file) {
        return res.status(400).send("Resume required");
    }

    const resume = req.file.filename;

    // 🔹 STEP 1: Get student name from DB
    const getNameSql = "SELECT name FROM students WHERE email = ?";

    db.query(getNameSql, [email], (err, result) => {
        if (err) return res.status(500).send("DB error");

        if (result.length === 0 || !result[0].name) {
            return res.send("Please complete your profile first");
        }

        const name = result[0].name;

        // 🔹 STEP 2: Prevent duplicate apply
        const checkSql = "SELECT * FROM applicants WHERE email=? AND job_id=?";

        db.query(checkSql, [email, job_id], (err, checkResult) => {
            if (err) return res.status(500).send("DB error");

            if (checkResult.length > 0) {
                return res.send("Already applied");
            }

            // 🔹 STEP 3: Insert application
            const insertSql = `
                INSERT INTO applicants (name, email, job_id, resume, status)
                VALUES (?, ?, ?, ?, 'Pending')
            `;

            db.query(insertSql, [name, email, job_id, resume], (err) => {
                if (err) return res.status(500).send("Error applying");

                res.send("Applied successfully");
            });
        });
    });
});



app.get("/jobs", (req, res) => {
    const sql = "SELECT * FROM jobs ORDER BY id DESC";

    db.query(sql, (err, results) => {
        if (err) return res.status(500).send("Error fetching jobs");
        res.json(results);
    });
});

app.get("/my-applications/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT a.*, j.job_title, j.location
        FROM applicants a
        JOIN jobs j ON a.job_id = j.id
        WHERE a.email = ?
        ORDER BY a.id DESC
    `;

    db.query(sql, [email], (err, result) => {
        if (err) return res.status(500).send("Error fetching applications");
        res.json(result);
    });
});

app.get("/student-offers/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT o.*, j.job_title
        FROM offers o
        JOIN applicants a ON o.applicant_id = a.id
        JOIN jobs j ON o.job_id = j.id
        WHERE a.email = ?
    `;

    db.query(sql, [email], (err, result) => {
        if (err) return res.status(500).send("Error fetching offers");
        res.json(result);
    });
});

app.get("/student/:email", (req, res) => {
    const email = req.params.email;

    db.query("SELECT * FROM students WHERE email=?", [email], (err, result) => {
        if (err) return res.status(500).send(err);
        res.json(result[0]);
    });
});

app.post("/student/update", (req, res) => {
    const { email, cgpa, branch, skills } = req.body;

    const sql = `
        UPDATE students 
        SET cgpa=?, branch=?, skills=? 
        WHERE email=?
    `;

    db.query(sql, [cgpa, branch, skills, email], (err) => {
        if (err) return res.status(500).send("Update failed");
        res.send("Profile updated");
    });
});

app.get("/dashboard/:email", (req, res) => {
    const email = req.params.email;

    
    const jobsQuery = "SELECT COUNT(*) AS jobs FROM jobs WHERE email = ?";
    
    const applicantsQuery = `
        SELECT COUNT(*) AS applicants 
        FROM applicants 
        WHERE job_id IN (SELECT id FROM jobs WHERE email = ?)
    `;

    const selectedQuery = `
        SELECT COUNT(*) AS selected 
        FROM applicants 
        WHERE status = 'Accepted' 
        AND job_id IN (SELECT id FROM jobs WHERE email = ?)
    `;

    const pendingQuery = `
        SELECT COUNT(*) AS pending 
        FROM applicants 
        WHERE status = 'Pending' 
        AND job_id IN (SELECT id FROM jobs WHERE email = ?)
    `;

    const activityQuery = `
        SELECT a.name, j.job_title, a.created_at
        FROM applicants a
        JOIN jobs j ON a.job_id = j.id
        WHERE j.email = ?
        ORDER BY a.created_at DESC
        LIMIT 5
    `;

   
    db.query(jobsQuery, [email], (err, jobsResult) => {
        if (err) return res.status(500).send(err);

        db.query(applicantsQuery, [email], (err, appResult) => {
            if (err) return res.status(500).send(err);

            db.query(selectedQuery, [email], (err, selResult) => {
                if (err) return res.status(500).send(err);

                db.query(pendingQuery, [email], (err, penResult) => {
                    if (err) return res.status(500).send(err);

                    db.query(activityQuery, [email], (err, actResult) => {
                        if (err) return res.status(500).send(err);

                        res.json({
                            jobs: jobsResult[0].jobs,
                            applicants: appResult[0].applicants,
                            selected: selResult[0].selected,
                            pending: penResult[0].pending,
                            activity: actResult
                        });
                    });
                });
            });
        });
    });
});




app.get("/admin/companies", (req, res) => {
    const sql = `
        SELECT Name, email 
        FROM register_info 
        WHERE Role = 'company'
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error fetching companies");
        }

        res.json(results);
    });
});

app.get("/candidates/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT a.id, a.name as student_name, a.job_id 
        FROM applicants a
        JOIN jobs j ON a.job_id = j.id
        WHERE j.email = ?
    `;

    db.query(sql, [email], (err, result) => {
        if (err) {
            console.error("DB ERROR:", err);
            return res.status(500).json({ error: err.message });
        }

        
        res.json(result || []);
    });
});

app.get("/offers/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT o.*, a.name AS student_name
        FROM offers o
        JOIN applicants a ON o.applicant_id = a.id
        WHERE o.recruiter_email = ?
    `;

    db.query(sql, [email], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });

        res.json(result || []);
    });
});

app.post("/generate-offer", (req, res) => {
    const { job_id, applicant_id, recruiter_email, role, salary, joining_date } = req.body;

    if (!job_id || !applicant_id || !role || !joining_date) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    // 🔹 Step 1: Get student + company details
    const detailsSql = `
        SELECT 
            a.name AS student_name, 
            a.email AS student_email, 
            j.job_title,
            r.Name AS company_name
        FROM applicants a
        JOIN jobs j ON a.job_id = j.id
        JOIN register_info r ON j.email = r.email
        WHERE a.id = ?
    `;

    db.query(detailsSql, [applicant_id], (err, result) => {
        if (err) {
            console.error("FETCH DETAILS ERROR:", err);
            return res.status(500).json({ message: "Error fetching details" });
        }

        if (result.length === 0) {
            return res.status(404).json({ message: "Applicant not found" });
        }

        const studentName = result[0].student_name;
        const studentEmail = result[0].student_email;
        const companyName = result[0].company_name || "HireStream Company";

        // 🔹 Step 2: Insert offer into DB
        const insertSql = `
            INSERT INTO offers (job_id, applicant_id, recruiter_email, role, salary, joining_date)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        db.query(insertSql, [job_id, applicant_id, recruiter_email, role, salary, joining_date], (err) => {
            if (err) {
                console.error("INSERT OFFER ERROR:", err);
                return res.status(500).json({ message: "Error saving offer" });
            }

            // 🔹 Step 3: Update applicant status
            db.query("UPDATE applicants SET status='Selected' WHERE id=?", [applicant_id]);

            // 🔹 Step 4: Create full offer letter HTML
            const offerHTML = `
                <div style="font-family: Arial; line-height: 1.6;">
                    <h2 style="color:#2563eb;">${companyName}</h2>
                    <p>Date: ${new Date().toLocaleDateString()}</p>

                    <p>To,<br><b>${studentName}</b></p>

                    <p><b>Subject: Offer of Employment</b></p>

                    <p>Dear ${studentName},</p>

                    <p>
                        We are pleased to offer you the position of 
                        <b>${role}</b> at <b>${companyName}</b>.
                    </p>

                    <p><b>Compensation:</b> INR ${salary}</p>
                    <p><b>Joining Date:</b> ${joining_date}</p>

                    <p>
                        We believe your skills and experience will be an excellent fit for our team.
                    </p>

                    <p>
                        Please confirm your acceptance by replying to this email.
                    </p>

                    <br>

                    <p>We look forward to welcoming you.</p>

                    <br>

                    <p>
                        Regards,<br>
                        <b>${companyName}</b><br>
                        Recruitment Team
                    </p>
                </div>
            `;

            // 🔹 Step 5: Send email
            const mailOptions = {
                from: "aditi.1809home@gmail.com", // ⚠️ must be your Gmail
                to: studentEmail,
                subject: `Offer Letter from ${companyName}`,
                html: offerHTML
            };

            transporter.sendMail(mailOptions, (mailErr, info) => {
                if (mailErr) {
                    console.error("MAIL ERROR:", mailErr);

                    return res.json({
                        message: "Offer generated but email failed"
                    });
                }

                res.json({
                    message: "Offer generated & email sent successfully"
                });
            });
        });
    });
});
app.get("/student/profile/:email", (req, res) => {
    const email = req.params.email;

    const sql = "SELECT * FROM students WHERE email = ?";

    db.query(sql, [email], (err, result) => {
        if (err) {
            console.error("PROFILE FETCH ERROR:", err);
            return res.status(500).send(err.message);
        }

        // If no profile exists → send empty structure
        if (result.length === 0) {
            return res.json({
                name: "",
                roll_no: "",
                branch: "",
                cgpa: "",
                backlog: "",
                phone: "",
                skills: "",
                profile_completed: 0
            });
        }

        res.json(result[0]);
    });
});

app.post("/student/profile", (req, res) => {
    console.log("HIT API");
    console.log("BODY:", req.body);
    console.log("BODY:", req.body);

    const { email, name, roll_no, branch, cgpa, backlog, phone, skills } = req.body;

    if (!email) {
        return res.status(400).send("Email is required");
    }

    // ✅ Step 1: Check if user is approved
    const checkUserSql = `
        SELECT * FROM register_info 
        WHERE email = ? AND status = 'verified'
    `;

    db.query(checkUserSql, [email], (err, userResult) => {
        if (err) {
            console.error("CHECK USER ERROR:", err);
            return res.status(500).send(err.message);
        }

        if (userResult.length === 0) {
            return res.status(403).send("User not approved yet");
        }

        // ✅ Step 2: Prepare values
        const cgpaVal = cgpa ? parseFloat(cgpa) : null;
        const backlogVal = backlog ? parseInt(backlog) : 0;

        const isComplete =
            name?.trim() &&
            roll_no?.trim() &&
            branch?.trim() &&
            cgpaVal !== null &&
            phone?.trim() &&
            skills?.trim();

        // ✅ Step 3: Check if already exists in students table
        db.query("SELECT * FROM students WHERE email = ?", [email], (err, result) => {
            if (err) {
                console.error("SELECT STUDENT ERROR:", err);
                return res.status(500).send(err.message);
            }

            if (result.length === 0) {
                // 🔵 INSERT
                const insertSql = `
                    INSERT INTO students 
                    (email, name, roll_no, branch, cgpa, backlog, phone, skills, profile_completed)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `;

                db.query(insertSql, [
                    email,
                    name,
                    roll_no,
                    branch,
                    cgpaVal,
                    backlogVal,
                    phone,
                    skills,
                    isComplete ? 1 : 0
                ], (err) => {
                    if (err) {
                        console.error("INSERT ERROR:", err);
                        return res.status(500).send(err.message);
                    }

                    res.json({
                        message: "Profile created",
                        profile_completed: isComplete
                    });
                });

            } else {
                // 🟢 UPDATE
                const updateSql = `
                    UPDATE students
                    SET name=?, roll_no=?, branch=?, cgpa=?, backlog=?, phone=?, skills=?, profile_completed=?
                    WHERE email=?
                `;

                db.query(updateSql, [
                    name,
                    roll_no,
                    branch,
                    cgpaVal,
                    backlogVal,
                    phone,
                    skills,
                    isComplete ? 1 : 0,
                    email
                ], (err) => {
                    if (err) {
                        console.error("UPDATE ERROR:", err);
                        return res.status(500).send(err.message);
                    }

                    res.json({
                        message: "Profile updated",
                        profile_completed: isComplete
                    });
                });
            }
        });
    });
});

app.post("/messages/send", (req, res) => {
    const { sender_email, receiver_email, message, sender_role } = req.body;

    if (!sender_email || !receiver_email || !message) {
        return res.status(400).json({ error: "Missing fields" });
    }

    const sql = `
        INSERT INTO messages (sender_email, receiver_email, message, sender_role)
        VALUES (?, ?, ?, ?)
    `;

    db.query(sql, [sender_email, receiver_email, message, sender_role], (err) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ error: "DB error" });
        }

        res.json({ success: true });
    });
});

app.get("/messages/:user1/:user2", (req, res) => {
    const { user1, user2 } = req.params;

    const sql = `
        SELECT * FROM messages
        WHERE 
            (sender_email = ? AND receiver_email = ?)
        OR
            (sender_email = ? AND receiver_email = ?)
        ORDER BY created_at ASC
    `;

    db.query(sql, [user1, user2, user2, user1], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error fetching messages");
        }

        res.json(result);
    });
});

app.post("/add-event", (req, res) => {
    const { email, job_id, event_name, event_date, status } = req.body;

    const sql = `
        INSERT INTO events (email, job_id, event_name, event_date, status)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [email, job_id, event_name, event_date, status], (err) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error adding event");
        }

        res.send("Event added successfully");
    });
});

app.get("/events/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT events.*, jobs.job_title
        FROM events
        JOIN jobs ON events.job_id = jobs.id
        WHERE events.email = ?
    `;

    db.query(sql, [email], (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error fetching events");
        }

        res.json(results);
    });
});

app.get("/applicants/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT applicants.*, jobs.job_title 
        FROM applicants 
        JOIN jobs ON applicants.job_id = jobs.id
        WHERE jobs.email = ?
    `;

    db.query(sql, [email], (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error fetching applicants");
        }

        res.json(results);
    });
});

app.post("/update-status", (req, res) => {
    const { id, status } = req.body;

    const sql = "UPDATE applicants SET status = ? WHERE id = ?";

    db.query(sql, [status, id], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error updating status");
        }

        res.send("Status updated");
    });
});



app.post("/send-otp", (req, res) => {
    const { email } = req.body;

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    otpStore[email] = {
        otp: otp,
        expires: Date.now() + 5 * 60 * 1000 
    };

    const mailOptions = {
        from: "your_email@gmail.com",
        to: email,
        subject: "Your OTP for HireStream Registration",
        text: `Your OTP is: ${otp}`
    };

    transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
            console.log(error);
            return res.status(500).send("Error sending OTP");
        }
        res.send("OTP sent successfully");
    });
});

app.post("/post-job", (req, res) => {
    const {
        email,
        job_title,
        department,
        employment_type,
        location,
        experience,
        salary,
        vacancies,
        skills,
        description,
        eligibility,
        deadline
    } = req.body;

    const sql = `
        INSERT INTO jobs 
        (email, job_title, department, employment_type, location, experience, salary, vacancies, skills, description, eligibility, deadline)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        email, job_title, department, employment_type, location,
        experience, salary, vacancies, skills, description, eligibility, deadline
    ], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error posting job");
        }

        res.send("Job posted successfully");
    });
});

app.get("/events", async (req, res) => {
    try {
        const [rows] = await db.promise().query(`
            SELECT event_name, event_date, status
            FROM events
            WHERE status = 'Confirmed'
            ORDER BY event_date DESC
        `);

        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).send("Error fetching events");
    }
});

app.get("/admin-stats", async (req, res) => {
    try {
        const [[{ totalStudents }]] = await db.promise().query(
            "SELECT COUNT(*) AS totalStudents FROM students"
        );

        const [[{ verifiedProfiles }]] = await db.promise().query(
            "SELECT COUNT(*) AS verifiedProfiles FROM register_info WHERE status = 'verified'"
        );

        const [[{ companyRequests }]] = await db.promise().query(
            "SELECT COUNT(*) AS companyRequests FROM register_info WHERE Role = 'company' AND status = 'pending'"
        );

        
        const [[{ studentRequests }]] = await db.promise().query(
            "SELECT COUNT(*) AS studentRequests FROM register_info WHERE Role = 'student' AND status = 'pending'"
        );

        res.json({
            totalStudents,
            verifiedProfiles,
            companyRequests,
            studentRequests
        });

    } catch (err) {
        console.error(err);
        res.status(500).send("Error fetching stats");
    }
});
app.get("/my-jobs/:email", (req, res) => {
    const email = req.params.email;

    const sql = "SELECT * FROM jobs WHERE email = ?";

    db.query(sql, [email], (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error fetching jobs");
        }

        res.json(results);
    });
});

app.delete("/delete-job/:id", (req, res) => {
    const id = req.params.id;

    const sql = "DELETE FROM jobs WHERE id = ?";

    db.query(sql, [id], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error deleting job");
        }

        res.send("Job deleted successfully");
    });
});

app.get("/students", (req, res) => {
    const sql = "SELECT * FROM students";

    db.query(sql, (err, result) => {
        if (err) return res.status(500).send("Error fetching students");
        res.json(result);
    });
});

app.get("/filter-students", (req, res) => {
    const { min_cgpa = 0, max_backlog = 999, branch = "" } = req.query;

    let sql = `
        SELECT * FROM students
        WHERE cgpa >= ?
        AND backlog <= ?
    `;

    let params = [min_cgpa, max_backlog];

    if (branch) {
        sql += " AND branch = ?";
        params.push(branch);
    }

    db.query(sql, params, (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error filtering students");
        }

        res.json(result);
    });
});

app.post("/notify-selected", (req, res) => {
    const { emails, message, job_id } = req.body;

    emails.forEach(email => {

        // send email
        transporter.sendMail({
            to: email,
            subject: "Placement Update",
            text: message
        });

        // prevent duplicate entry
        const checkSql = `
            SELECT * FROM job_notifications 
            WHERE job_id=? AND student_email=?
        `;

        db.query(checkSql, [job_id, email], (err, result) => {
            if (result.length === 0) {
                db.query(
                    "INSERT INTO job_notifications (job_id, student_email) VALUES (?, ?)",
                    [job_id, email]
                );
            }
        });
    });

    res.send("Notifications + eligibility saved");
});

app.get("/eligible-jobs/:email", (req, res) => {
    const email = req.params.email;

    const sql = `
        SELECT job_id FROM job_notifications
        WHERE student_email = ?
    `;

    db.query(sql, [email], (err, result) => {
        if (err) return res.status(500).send("Error");

        const allowedJobs = result.map(r => r.job_id);
        res.json(allowedJobs);
    });
});


app.get("/check-eligibility/:email/:job_id", (req, res) => {
    const { email, job_id } = req.params;

    const sql = `
        SELECT * FROM job_notifications
        WHERE student_email = ? AND job_id = ?
    `;

    db.query(sql, [email, job_id], (err, result) => {
        if (err) return res.status(500).send("Error");

        if (result.length > 0) {
            res.json({ allowed: true });
        } else {
            res.json({ allowed: false });
        }
    });
});


app.post("/register", (req, res) => {
    const { role, first_name, last_name, email, password, otp } = req.body;

    if (!otpStore[email]) {
        return res.status(400).send("OTP not requested");
    }

    const storedOtp = otpStore[email];

    if (Date.now() > storedOtp.expires) {
        return res.status(400).send("OTP expired");
    }

    if (storedOtp.otp !== otp) {
        return res.status(400).send("Invalid OTP");
    }

    const checkSql = "SELECT * FROM register_info WHERE email = ?";

    db.query(checkSql, [email], (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Server error");
        }

        if (results.length > 0) {
            return res.status(400).send("Account already exists with this email");
        }

        const fullName = first_name + " " + last_name;

       const insertSql = `
            INSERT INTO register_info (Role, Name, email, Password, status)
            VALUES (?, ?, ?, ?, 'pending')
        `;

        db.query(insertSql, [role, fullName, email, password], (err, result) => {
            if (err) {
                console.log(err);
                return res.status(500).send("Error registering user");
            }

            delete otpStore[email];
            res.send("Registration successful");
        });
    });
});



app.post("/login", (req, res) => {
    const { role, email, password } = req.body;

    if (role === "admin" && email === "admin@hirestream.com" && password === "admin123") {
        return res.send("Admin login successful");
    }

    const sql = `
        SELECT * FROM register_info 
        WHERE role = ? AND email = ? AND password = ?
    `;

    db.query(sql, [role, email, password], (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Server error");
        }

        if (results.length === 0) {
            return res.status(401).send("Invalid credentials");
        }

        const user = results[0];

        if (user.status !== "verified") {
            return res.status(403).send("Account not verified by Placement Cell");
        }

        
        res.send("Login successful");
    });
});


app.post("/verify-user", (req, res) => {
    const { email } = req.body;

    const sql = "UPDATE register_info SET status='verified' WHERE email=?";

    db.query(sql, [email], (err) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Error verifying user");
        }

        res.send("User verified successfully");
    });
});


app.get("/pending-users", (req, res) => {
    const sql = "SELECT * FROM register_info WHERE status='pending'";

    db.query(sql, (err, results) => {
        if (err) return res.status(500).send(err);

        res.json(results);
    });
});


app.get("/register", (req, res) => {
    res.send("Register API is working");
});



app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});