import express from "express";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import pg from "pg";

const app = express();
const port = 3000;

dotenv.config();

const db = new pg.Client({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT
});
db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let currentUserId = 11;

let users = [];


async function checkVisisted() {
  const result = await db.query(
    "SELECT country_code FROM visited_countries JOIN users ON users.id = user_id WHERE user_id = $1; ",
    [currentUserId]
  );
  let countries = [];
  result.rows.forEach((country) => {
    countries.push(country.country_code);
  });
  return countries;
}
// async function checkVisisted() {
//   const result = await db.query(
//     "SELECT country_code FROM visited_countries JOIN users ON users.id = user_id WHERE user_id = $1;",
//     [currentUserId]
//   );

//   // Normalize: remove spaces + ensure uppercase so SVG IDs match
//   return result.rows.map(row =>
//     row.country_code.toString().trim().toUpperCase()
//   );
// }

async function getCurrentUser() {
  const result = await db.query("SELECT * FROM users");
  users = result.rows;
  return users.find((user) => user.id == currentUserId);
}

app.get("/", async (req, res) => {
  const countries = await checkVisisted();
  const currentUser = await getCurrentUser();
  res.render("index.ejs", {
    countries: countries,
    total: countries.length,
    users: users,
    color: currentUser.color,
  });
});



app.post("/add", async (req, res) => {
  const input = req.body["country"];
  const currentUser = await getCurrentUser();
  // ✅ If user submits empty input, show error
  if (!input || input.trim() === "") {
    return res.render("index.ejs", {
      countries: await checkVisisted(),
      total: (await checkVisisted()).length,
      users: users,
      color: currentUser.color,
      error: "Country name cannot be empty!",
    });
  }
  try {
    const result = await db.query(
      "SELECT country_code FROM countries WHERE LOWER(country_name) LIKE '%' || $1 || '%';",
      [input.toLowerCase()]
    );


   if (result.rows.length === 0) {
      const countries = await checkVisisted();
      return res.render("index.ejs", {
        countries: countries,
        total: countries.length,
        users: users,
        color: currentUser.color,
        error: "Country not found!", // Pass error to template
      });
    }

    const data = result.rows[0];
    const countryCode = data.country_code;

     const ress=await db.query(
        "SELECT * FROM visited_countries WHERE(country_code=$1 AND user_id=$2) ;",[countryCode,currentUser.id] );

        if(ress.rows.length>0)
        {
            const countries = await checkVisisted();
      return res.render("index.ejs", {
        countries: countries,
        total: countries.length,
        users: users,
        color: currentUser.color,
        error: "Country already exists !", // Pass error to template
      });
        }

    try {
      await db.query(
        "INSERT INTO visited_countries (country_code, user_id) VALUES ($1, $2)",
        [countryCode, currentUserId]
      );
      res.redirect("/");
    } catch (err) {
      console.log(err);
    }
  } catch (err) {
    console.log(err);
  }
});
  app.post("/delete",async(req,res)=>
  {
      const currentUser = await getCurrentUser();
   
    try{
      const result= await db.query("DELETE FROM visited_countries where user_id=$1 ",[currentUser.id]);
    
      res.redirect("/");
    }
    catch (err) {
      console.log(err);
    }
  })
app.post("/user", async (req, res) => {
  if (req.body.add === "new") {
    res.render("new.ejs");
  } else {
    currentUserId = req.body.user;
    res.redirect("/");
  }
});

app.post("/new", async (req, res) => {
  const name = req.body.name;
  const color = req.body.color;
  const check= await db.query("SELECT name FROM users WHERE name=$1",[name]);
  if(check.rows.length>0)
  {
       return res.status(400).send("User already exists!");
  }
  const result = await db.query(
    "INSERT INTO users (name, color) VALUES($1, $2) RETURNING *;",
    [name, color]
  );

  const id = result.rows[0].id;
  currentUserId = id;

  res.redirect("/");
});



app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
