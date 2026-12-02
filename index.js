import express from "express"
import 'dotenv/config'
import { MongoClient, ObjectId, ServerApiVersion } from "mongodb";
import cors from "cors";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
const PORT = 3001;

const { MONGO_URL: uri, CLIENT_URL } = process.env;

app.use(cors());
app.use(express.json());

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const db = client.db("spaceStudio");
const addCourseCollection = db.collection("server1");
const addBookingsCollection = db.collection("server2");

const JWKS = CLIENT_URL
  ? createRemoteJWKSet(new URL(`${CLIENT_URL}/api/auth/jwks`))
  : null;

const verified = async (req, res, next) => {
  if (!JWKS) {
    return res
      .status(500)
      .send({ error: "Server auth is not configured (missing CLIENT_URL)." });
  }

  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    return res.status(401).send({ error: "Missing Authorization token." });
  }

  const token = auth.slice("Bearer ".length);
  try {
    const { payload } = await jwtVerify(token, JWKS);
    req.auth = payload;
    return next();
  } catch {
    return res.status(401).send({ error: "Invalid or expired token." });
  }
};

async function connectDb() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
  }
}

// Connect once at startup and keep the client open for the app's lifetime
await connectDb()

app.use(express.json())

app.post("/add-course",verified, async (req, res) => {
  try {
    const data = req.body
    const result = await addCourseCollection.insertOne(data)
    
    res.send(result)
  } catch (err) {
    
    res.status(500).send({ error: "Failed to add course" })
  }
})

app.get("/courses", async(req,res)=>{
    try{
        const data= await addCourseCollection.find().toArray()
        res.send(data)
    }catch(err){
        res.send({erorr:`failed to find data`})
    }
})
app.get("/courses/:id",async(req,res)=>{
    const{id}=req.params
    const data= await addCourseCollection.findOne({_id:new ObjectId(id)})
    res.send(data)
})
app.get("/my-courses/:email", verified, async (req, res) => {
  const { email } = req.params;
  if (req.auth?.email !== email) {
    return res.status(403).send({ error: "Forbidden" });
  }

  const data = await addCourseCollection.find({ ownerEmail: email }).toArray();
  res.send(data);
});

app.put("/courses/:id", verified, async (req, res) => {
  const { id } = req.params;
  const data = await addCourseCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: req.body }
  );
  res.send(data);
});

app.delete("/courses/:id", verified, async (req, res) => {
  const { id } = req.params;
  const data = await addCourseCollection.deleteOne({ _id: new ObjectId(id) });
  res.send(data);
});

app.post("/bookings", verified, async (req, res) => {
  try {
    const data = req.body;
    const result = await addBookingsCollection.insertOne(data);

    res.send(result);
  } catch (err) {
    res.status(500).send({ error: "Failed to add course" });
  }
});

app.get("/my-bookings/:email", verified, async (req, res) => {
  const { email } = req.params;
  if (req.auth?.email !== email) {
    return res.status(403).send({ error: "Forbidden" });
  }

  const data = await addBookingsCollection
    .find({ creatorEmail: email })
    .toArray();
  res.send(data);
});

app.put("/bookings/:id", verified, async (req, res) => {
  const { id } = req.params;
  const data = await addBookingsCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: req.body }
  );
  res.send(data);
});

app.delete("/bookings/:id", verified, async (req, res) => {
  const { id } = req.params;
  const data = await addBookingsCollection.deleteOne({
    _id: new ObjectId(id),
  });
  res.send(data);
});

app.get("/", (req, res) => {
  res.send({ msg: 'server is running' })
})

app.listen(PORT, () => {
  console.log(`server is running at ${PORT}`)
})

export default app
