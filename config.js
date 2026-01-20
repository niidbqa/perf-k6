export default {
  "baseURL": "https://api.polanji.com",
  "credentials": {
    "username": "performancetest09@gmail.com",
    "password": "user123456"
  },
  "courseId": 19,
  "userId": 13,
  "execution": {
    "mode": "sequential"
  },
  "endpointGroups": [
    {
      "name": "courses",
      "mode": "parallel",
      "endpoints": [
        {
          "name": "getCourse",
          "method": "GET",
          "path": "/courses/{courseId}",
          "auth": true
        },
        {
          "name": "listAllCourses",
          "method": "GET",
          "path": "/courses",
          "auth": true
        }
      ]
    },
    {
      "name": "enrollment",
      "mode": "sequential",
      "endpoints": [
        {
          "name": "enrollCourse",
          "method": "POST",
          "path": "/enroll",
          "auth": true,
          "body": {
            "course_id": "{courseId}",
            "user_id": "{userId}"
          }
        }
      ]
    }
  ],
  "loadTest": {
    "stages": [
      { "duration": "5s", "target": 5 },
      { "duration": "10s", "target": 5 },
      { "duration": "5s", "target": 0 }
    ]
  },
  "stressTest": {
    "stages": [
      { "duration": "5s", "target": 5 },
      { "duration": "10s", "target": 5 },
      { "duration": "5s", "target": 0 }
    ]
  }
};