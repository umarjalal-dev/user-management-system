// Requires
const fs = require("fs");
const express = require("express");
const path = require("path");
const formidable = require("formidable");
const { MongoClient, ObjectId } = require("mongodb");


// Express Server/Port
const app = express();
const PORT = 3000;

// MongoDatabase 

const url = "mongodb://127.0.0.1:27017";
const client = new MongoClient(url);

// DATABASE and COLLECTION

const DATABASE = "user_management";
const COLLECTION = "users";
    
// connecting the database 
async function connectedToMongoDB() {
    try {
        await client.connect();
        console.log("Server is connected to MongoDB");
    }
    catch (err) {
        console.log(err);
    }
}
connectedToMongoDB();

// MiddleWares

app.use(express.json());
app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes

// for main page route
app.get("/", async (req, res) => {
    const collection = client.db(DATABASE).collection(COLLECTION);
    const users = await collection.find().toArray();
    res.render("index", { users })
})
// end of main page api

// for adduser page route
app.get("/addUser", (req, res) => {
    res.render("addUser")
})
// end of adduser page

// for adding data at database api

app.post("/create", (req, res) => {
    const form = new formidable.IncomingForm();
    form.parse(req, async (err, fields, files) => {
        if (err) {
            console.log(err);
            return

        }
        const name = fields.name[0];
        const email = fields.email[0];
        const phone = fields.phone[0];
        const age = fields.age[0];
        const profilePath = files.profile[0].filepath;
        const profileOriginalName = files.profile[0].originalFilename;
        const extension = profileOriginalName.split(".").pop();

        const collection = client.db(DATABASE).collection(COLLECTION);
        const existingUser = await collection.findOne({ email: email });
        if (existingUser) {
            res.send("user with this email is already exist in database")
            return
        }
        const result = await collection.insertOne({
            name: name,
            email: email,
            phone: phone,
            age: age,
            profile: profileOriginalName
        })

        const insertedId = result.insertedId.toString();
        const profileNewName = `${insertedId}.${extension}`;
        const uploadDir = path.join(__dirname, "uploads");
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir)
        }
        const profileNewPath = path.join(uploadDir, profileNewName);
        fs.copyFile(profilePath, profileNewPath, (err) => {
            if (err) {
                console.log(err);
                return
            }
            fs.unlink(profilePath, (err) => {
                if (err) {
                    console.log(err);
                    return
                }
            })
        })
        res.redirect('/');
    })
})

// end of addinguser api

// for deleting the user and image too

app.post("/deleteUser", async (req, res) => {
    const id = req.body.id;
    const collection = client.db(DATABASE).collection(COLLECTION);
    const user = await collection.findOne({ _id: new ObjectId(id) });
    if (!user) {
        res.status(404).send("user is not found")
        return
    }
    await collection.deleteOne({ _id: new ObjectId(id) });
    res.redirect("/")
    if (user.profile) {
        const profileImageExtension = user.profile.split(".").pop();
        const profileImageName = `${id}.${profileImageExtension}`;
        const profileImagePath = path.join(__dirname, "uploads", profileImageName);
        if (fs.existsSync(profileImagePath)) {
            fs.unlink(profileImagePath, (err) => {
                if (err) {
                    console.log(err);
                }
            })
        }
    }
})
// end of deleting the user and image api

// for editUser Page
app.get("/editUser/:id", async (req, res) => {
    const id = req.params.id;
    const collection = client.db(DATABASE).collection(COLLECTION);
    const user = await collection.findOne({ _id: new ObjectId(id) })
    if (!user) {
        res.status(404).send("user not found")
        return
    }
    res.render("editUser", { user });
});
// end of edituser page

// for editing user and image

app.post("/updateUser/:id", (req, res) => {
    const id = req.params.id;
    const form = new formidable.IncomingForm({
        allowEmptyFiles: true,
        minFileSize: 0
    });
    form.parse(req, async (err, fields, files) => {
        if (err) {
            console.log(err);
            return
        }
        const name = fields.name[0];
        const email = fields.email[0];
        const phone = fields.phone[0];
        const age = fields.age[0];

        const collection = client.db(DATABASE).collection(COLLECTION);
        const user = await collection.findOne({ _id: new ObjectId(id) });
        if (!user) {
            res.send("user is not found")
            return

        }
        const existingUser = await collection.findOne({ email: email, _id: { $ne: new ObjectId(id) } });
        if (existingUser) {
            res.send("user with this email is already exist at database")
            return
        }
        await collection.updateOne({ _id: new ObjectId(id) }, {
            $set: {
                name: name,
                email: email,
                phone: phone,
                age: age
            }

        });
        if (files.profile && files.profile[0].size > 0) {
            const profilePath = files.profile[0].filepath;
            const profileOriginalName = files.profile[0].originalFilename;
            const extension = profileOriginalName.split(".").pop();
            const imageNewName = `${id}.${extension}`;
            const imageNewPath = path.join(__dirname, "uploads", imageNewName);
            fs.copyFileSync(profilePath, imageNewPath);
            if (user.profile) {
                const imageOldExtension = user.profile.split(".").pop();
                const imageOldName = `${id}.${imageOldExtension}`;
                const imageOldPath = path.join(__dirname, "uploads", imageOldName);
                if (imageOldPath !== imageNewPath && fs.existsSync(imageOldPath)) {
                    fs.unlinkSync(imageOldPath)
                }

            }
            await collection.updateOne({ _id: new ObjectId(id) }, {
                $set: {
                    profile: profileOriginalName
                }
            });
            fs.unlinkSync(profilePath)
        }
        res.redirect("/")


    })
})


app.listen(PORT, () => {
    console.log("Server is listing at Port", PORT);
})