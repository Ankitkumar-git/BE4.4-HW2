require("dotenv").config()
const express = require("express")
const cors = require("cors")
const mongoose = require("mongoose")
const Hotel = require("./models/hotel.model")

const app = express()

// lets the hosted React app, which has a different address, call this API
app.use(cors())
app.use(express.json())

const PORT = process.env.PORT || 3000
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hotelDB"

let connection

// Connects once and reuses the connection; tries again if it failed
function connectDatabase() {
    if (!connection) {
        connection = mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 }).catch((error) => {
            connection = undefined
            throw error
        })
    }
    return connection
}

// On a host such as Vercel there is no startup step, so connect before handling a request
app.use(async (req, res, next) => {
    try {
        await connectDatabase()
        next()
    } catch (error) {
        console.error("Error connecting to database:", error.message)
        res.status(500).json({ error: "Database connection failed" })
    }
})

// Runs a query and sends the result, or a 404 / 500 error
async function sendResult(res, query) {
    try {
        const result = await query
        if (!result || result.length === 0) {
            return res.status(404).json({ error: "Hotel not found" })
        }
        res.json(result)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Failed to fetch hotel data" })
    }
}

// 1. All hotels
app.get("/hotels", (req, res) => {
    sendResult(res, Hotel.find())
})

// 2. Hotel by name
app.get("/hotels/:hotelName", (req, res) => {
    sendResult(res, Hotel.findOne({ name: req.params.hotelName }))
})

// 3. Hotel by phone number
app.get("/hotels/directory/:phoneNumber", (req, res) => {
    sendResult(res, Hotel.findOne({ phoneNumber: req.params.phoneNumber }))
})

// 4. Hotels by rating
app.get("/hotels/rating/:hotelRating", (req, res) => {
    const rating = Number(req.params.hotelRating)
    if (Number.isNaN(rating)) {
        return res.status(400).json({ error: "Rating must be a number" })
    }
    sendResult(res, Hotel.find({ rating }))
})

// 5. Hotels by category
app.get("/hotels/category/:hotelCategory", (req, res) => {
    sendResult(res, Hotel.find({ category: req.params.hotelCategory }))
})

// Create a new hotel
app.post("/hotels", async (req, res) => {
    try {
        const hotel = await Hotel.create(req.body || {})
        res.status(201).json({ message: "Hotel added successfully", hotel })
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({ error: error.message })
        }
        console.error(error)
        res.status(500).json({ error: "Failed to add hotel" })
    }
})

// Delete a hotel by ID
app.delete("/hotels/:hotelId", async (req, res) => {
    const { hotelId } = req.params

    if (!mongoose.isValidObjectId(hotelId)) {
        return res.status(400).json({ error: "Invalid hotel ID" })
    }

    try {
        const hotel = await Hotel.findByIdAndDelete(hotelId)
        if (!hotel) {
            return res.status(404).json({ error: "Hotel not found" })
        }
        res.json({ message: "Hotel deleted successfully", hotel })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Failed to delete hotel" })
    }
})

// Update a hotel by ID
app.post("/hotels/:hotelId", async (req, res) => {
    const { hotelId } = req.params

    if (!mongoose.isValidObjectId(hotelId)) {
        return res.status(400).json({ error: "Invalid hotel ID" })
    }

    try {
        const hotel = await Hotel.findByIdAndUpdate(hotelId, req.body || {}, {
            returnDocument: "after",
            runValidators: true,
        })
        if (!hotel) {
            return res.status(404).json({ error: "Hotel not found" })
        }
        res.json({ message: "Hotel updated successfully", hotel })
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ error: error.message })
        }
        console.error(error)
        res.status(500).json({ error: "Failed to update hotel" })
    }
})

// Start a server only when run with "node index.js"
if (require.main === module) {
    connectDatabase()
        .then(() => {
            console.log("Connected to database")
            app.listen(PORT, () => {
                console.log(`Server is running on http://localhost:${PORT}`)
            })
        })
        .catch((error) => {
            console.error("Error connecting to database:", error.message)
        })
}

module.exports = app
