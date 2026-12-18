FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY FlightApi/FlightApi.csproj FlightApi/
RUN dotnet restore FlightApi/FlightApi.csproj
COPY FlightApi/ FlightApi/
RUN dotnet publish FlightApi/FlightApi.csproj -c Release --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/ ./
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "FlightApi.dll"]
