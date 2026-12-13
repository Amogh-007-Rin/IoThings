import mongoose from "mongoose";
import { config } from "../lib/config";
import chalk from "chalk";
// Function to connet to Database
export const connectDB = async () => {
  try {
    await mongoose.connect(config.connectionString);
    console.log(chalk.bold.green("MongoDB connected successfully."));
  } catch (error) {
    console.error(chalk.bold.red("MongoDB connection error:"), error);
    throw error;
  }
};
