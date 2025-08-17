const express = require('express');
const app = express();
const cors = require('cors');
 //first i jsonwebtoken no-1
const jwt = require('jsonwebtoken');
 //HTTP-ONLY-COOKIE ( i cookie-parser)
const cookieParser = require('cookie-parser')
const port = process.env.PORT || 3000;
require('dotenv').config();



app.use(cors(
  {
      origin: ['http://localhost:5173'
        , 'https://jobsphere-6fa10.web.app',
        'https://jobsphere-6fa10.firebaseapp.com'
      ],
      credentials:true
  }
));
app.use(express.json());
 //HTTP-ONLY-COOKIE ( i cookie-parser) 
 app.use(cookieParser())



 // making protection shield
 const verifyToken = (req,res,next)=>{

    const token = req.cookies?.token;
    if(!token){
        return res.status(401).send({message: 'Unauthorized access'})
    }
    jwt.verify(token, process.env.JWT_SECRET, (err, decoded)=>{
          if(err){
              return res.status(401).send({message: 'Unauthorized access'})
          }
          req.user = decoded;
            next();

    })

  
 }


 const verify = (req,res, next)=>{

   const token = req.cookies?.token;
   if(!token){
    res.status(401).send({message:"Unauthorizied"})

   }
   jwt.verify(token, process.env.JWT_SECRET, (err,decoded)=>{
    if(err){
         res.status(401).send({message:"Unauthorizied"})
    }
    req.user = decoded;
    next();
   })

 }




const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.ht5sdry.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;




app.get('/', (req, res) => {
    res.send('Job portal running!');
})




// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        // await client.connect();
        // Send a ping to confirm a successful connection
        // await client.db("admin").command({ ping: 1 });
        // console.log("Pinged your deployment. You successfully connected to MongoDB!");

        const categoriesCollection = client.db("JobPortal").collection("Category");
        const jobsCollection = client.db("JobPortal").collection("jobs");
        const jobApplicationsCollection = client.db("JobPortal").collection("jobApplications");

        //first i jsonwebtoken no-1
        //make jwt api
        //Auth related apis
        //HTTP-ONLY-COOKIE ( i cookie-parser)

          app.post('/jwt', async(req,res)=>{
            const user = req.body;
            const token = jwt.sign(user, process.env.JWT_SECRET, {expiresIn:'1h'})
           
            //sending browser cookie
            res.cookie('token', token, {
                httpOnly:true,
                secure:process.env.NODE_ENV ==='production',
                 sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
            })
            res.send({success:true})

           
          })

          app.post('/logout' , (req,res)=>{
            res.clearCookie('token', {
                httpOnly:true,
                secure:process.env.NODE_ENV ==='production',
                 sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
            })
            res.send({success:true})
          })





        // POST multiple categories
       app.post('/postcategories',  async (req, res) => {
          const category = req.body;
          const result = await categoriesCollection.insertMany(category);
          res.send(result);
        });
        //post one
       app.post('/postcategory', async (req, res) => {
          const category = req.body;
          const result = await categoriesCollection.insertOne(category);
          res.send(result);
        });
        
          // get all categories
        app.get('/getcategories', async (req, res) => {
          const query = {};
          const categories = await categoriesCollection.find(query).toArray();
          res.send(categories);
        });


        //post multiple jobs
        app.post('/postjobs', verifyToken, async (req, res) => { 
            const jobs = req.body;
            const result = await jobsCollection.insertMany(jobs);
            res.send(result);
        });

        //post one job
        app.post('/postjob',verifyToken, async(req,res)=>{
            const job = req.body;
            const result = await jobsCollection.insertOne(job);
            res.send(result);
            
        })

        // get all jobs
        app.get('/getjobs', async (req, res) => {
            const email = req.query.email; 
             let query = {};

            if(email){
                 query = {hr_email: email};
            }
          
            const jobs = await jobsCollection.find(query).toArray();
            res.send(jobs);
        });

        //get job by jobType
        app.get('/getjobs/:jobType', async (req, res) => {
            const jobType = req.params.jobType;
            const query = { jobType: jobType };
            const jobs = await jobsCollection.find(query).toArray();
            res.send(jobs);
        });
        //get job by id
        app.get('/getjob/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const job = await jobsCollection.findOne(query);
            res.send(job);
        });

        //post job application
        app.post('/post-job-application', verifyToken, async (req, res) => {
            const jobApplication = req.body;
            const result = await jobApplicationsCollection.insertOne(jobApplication);

            //not the best way , use aggregation
            const id = jobApplication.jobId;
            const query = {_id : new ObjectId(id)}
            const job = await jobsCollection.findOne(query);
            let jobCount = 0;
            if(job.applicationCount){
                 
                jobCount = job.applicationCount + 1;

            }
            else{
                jobCount = 1;
            }
            //update job info
            const updateQuery = { _id: new ObjectId(id) };
            const updateDoc = {
                $set: {
                    applicationCount: jobCount
                },
            };
            const updateResult = await jobsCollection.updateOne(updateQuery, updateDoc);


            res.send(result);
        });
          
        /// petch job application by id status
        app.patch('/update-applicant-status/:id', verifyToken, async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const upDatedDoc = {
                $set: {
                    status: req.body.status
                }
            }
            const jobApplication = await jobApplicationsCollection.updateOne(query , upDatedDoc);
            res.send(jobApplication);
        });

        // get all job applications
        app.get('/post-job-applications', verifyToken, async (req, res) => {
            const email = req.query.email;
            const query = {
                       applicantEmail: email
            };
            if(req.user.email !==email){
                return res.status(401).send({message:"Forbidden"})
            }
            const result = await jobApplicationsCollection.find(query).toArray();
            
            for(const application of result){
                const jobId = application.jobId;
                const jobQuery ={_id: new ObjectId(jobId) };
                const jobResult = await jobsCollection.findOne(jobQuery);
                if(jobResult){
                    application.company_logo = jobResult.company_logo;
                    application.jobType = jobResult.jobType;
                    application.salary = jobResult.salary;
                }
            }
            res.send(result);



        });

        //get applicants
        app.get('/get-applicants/:jobId', async (req, res) => {
            const jobId = req.params.jobId;
            const query = { jobId: jobId };
            const applicants = await jobApplicationsCollection.find(query).toArray();
            res.send(applicants);
        });

        //detelte my application
        app.delete('/delete-job-application/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await jobApplicationsCollection.deleteOne(query);
            res.send(result);
        });



    }




    finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);




app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});