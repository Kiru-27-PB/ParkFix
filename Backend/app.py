from flask_cors import CORS
from flask import Flask, jsonify, request
from database import get_db_connection
from werkzeug.security import generate_password_hash, check_password_hash
import mysql.connector

app = Flask(__name__)

CORS(app)

@app.route("/")
def home():
    return "Welcome to ParkFix!"


@app.route("/test-db")
def test_db():
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("SHOW TABLES")
        tables = cursor.fetchall()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Database connected successfully!",
            "tables": [table[0] for table in tables]
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/register", methods=["POST"])
def register():

    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request"}), 400

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    phone = data.get("phone")

    if not name or not email or not password:
        return jsonify({
            "error": "Name, email and password are required"
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters"
        }), 400

    hashed_password = generate_password_hash(password)

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO users (name, email, password, phone)
            VALUES (%s, %s, %s, %s)
        """

        values = (name, email, hashed_password, phone)

        cursor.execute(query, values)
        connection.commit()

        return jsonify({
            "message": "Registration successful!",
            "user_id": cursor.lastrowid
        }), 201

    except mysql.connector.IntegrityError:
        return jsonify({
            "error": "Email already registered"
        }), 409

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()

@app.route("/login", methods=["POST"])
def login():

    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request"}), 400

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "error": "Email and password are required"
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        query = "SELECT * FROM users WHERE email = %s"
        cursor.execute(query, (email,))

        user = cursor.fetchone()

        if user and check_password_hash(user["password"], password):

            return jsonify({
                "message": "Login successful!",
                "user_id": user["user_id"],
                "name": user["name"],
                "role": user["role"]
            }), 200

        return jsonify({
            "error": "Invalid email or password"
        }), 401

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()

@app.route("/parks", methods=["GET"])
def get_parks():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT * FROM parks")

        parks = cursor.fetchall()

        return jsonify({
            "message": "Parks retrieved successfully!",
            "parks": parks
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()

@app.route("/report-complaint", methods=["POST"])
def report_complaint():

    data = request.get_json()

    if not data:
        return jsonify({"error": "Invalid request"}), 400

    user_id = data.get("user_id")
    park_id = data.get("park_id")
    category = data.get("category")
    description = data.get("description")

    if not all([user_id, park_id, category, description]):
        return jsonify({
            "error": "All fields are required"
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO complaints
            (user_id, park_id, category, description)
            VALUES (%s, %s, %s, %s)
        """

        values = (user_id, park_id, category, description)

        cursor.execute(query, values)
        connection.commit()

        complaint_id = cursor.lastrowid

        return jsonify({
            "message": "Complaint submitted successfully!",
            "complaint_id": complaint_id
        }), 201

    except mysql.connector.IntegrityError:
        return jsonify({
            "error": "Invalid user ID or park ID"
        }), 400

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()

@app.route("/complaints", methods=["GET"])
def get_complaints():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                c.complaint_id,
                u.name AS citizen_name,
                p.park_name,
                c.category,
                c.description,
                c.priority,
                c.status,
                c.created_at
            FROM complaints c
            JOIN users u ON c.user_id = u.user_id
            JOIN parks p ON c.park_id = p.park_id
            ORDER BY c.created_at DESC
        """

        cursor.execute(query)
        complaints = cursor.fetchall()

        return jsonify({
            "message": "Complaints retrieved successfully!",
            "complaints": complaints
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()

@app.route("/complaints/<int:complaint_id>", methods=["GET"])
def track_complaint(complaint_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                c.complaint_id,
                u.name AS citizen_name,
                p.park_name,
                c.category,
                c.description,
                c.priority,
                c.status,
                c.created_at,
                c.updated_at
            FROM complaints c
            JOIN users u ON c.user_id = u.user_id
            JOIN parks p ON c.park_id = p.park_id
            WHERE c.complaint_id = %s
        """

        cursor.execute(query, (complaint_id,))
        complaint = cursor.fetchone()

        if complaint:
            return jsonify({
                "message": "Complaint found!",
                "complaint": complaint
            })

        return jsonify({
            "error": "Complaint not found"
        }), 404

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()

if __name__ == "__main__":
    app.run(debug=True)
