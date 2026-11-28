# ---- Bước 1: build file jar bằng Gradle wrapper của project ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY . .
# file gradlew lấy từ Windows có thể mang ký tự xuống dòng CRLF và mất quyền chạy
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew \
    && ./gradlew bootJar -x test --no-daemon \
    && cp "$(ls build/libs/*.jar | grep -v plain | head -n 1)" /app/app.jar

# ---- Bước 2: image chạy, chỉ có JRE ----
FROM eclipse-temurin:21-jre
ENV TZ=Asia/Ho_Chi_Minh
WORKDIR /app
COPY --from=build /app/app.jar app.jar
# gói free của Render: 512 MB RAM, 0,1 CPU -> giới hạn heap và dùng GC nhẹ để không bị tràn bộ nhớ
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -Xss512k -XX:TieredStopAtLevel=1"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
